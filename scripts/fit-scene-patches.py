"""
Fits the hero's animation sheets (the boy, the tree) to the picture they sit
on, so a patch has no seam at all (public/bg/scene/<variant>-<part>.webp).

For each variant (day/night x 16x9/9x16):
  1. The patch rectangle (rects.json, % of the picture) is cut from the same
     picture that is shown (public/bg/<variant>.webp, full size: the frames are
     at its resolution, pixel for pixel).
  2. The frames' tone is matched to that cut: a per-channel gain and offset,
     fitted on frame 1 (the pose painted in the picture). Night frames are
     matched to the night picture.
  3. Each frame keeps only what moves (the blink, the page, the leaves): the
     pixels that differ from frame 1 (the rest pose), joined into solid areas,
     keeping only the large ones (for the boy: away from the frame edges and
     around the head and book — the generator left stray blocks around him),
     holes filled, feathered. Whatever all
     frames share is never drawn: the picture shows through. Frame 1 is fully
     transparent: at rest the visitor sees the picture itself.

Usage: python3 scripts/fit-scene-patches.py [originals dir]
(default: _private/assets-src-bg/scene-orig, the rectangular sheets).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from collections import deque

ROOT = Path(__file__).resolve().parent.parent
ORIG = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "_private/assets-src-bg/scene-orig"
SCENE = ROOT / "public/bg/scene"
RECTS = json.loads((SCENE / "rects.json").read_text())


def components(mask: np.ndarray) -> list[np.ndarray]:
    """4-connected areas of a boolean mask (small images: a plain flood fill)."""
    seen = np.zeros_like(mask, dtype=bool)
    h, w = mask.shape
    out = []
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]:
            continue
        area = np.zeros_like(mask, dtype=bool)
        queue = deque([(y0, x0)])
        seen[y0, x0] = True
        while queue:
            y, x = queue.popleft()
            area[y, x] = True
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    queue.append((ny, nx))
        out.append(area)
    return out


def fill_holes(mask: np.ndarray) -> np.ndarray:
    """Everything not reachable from the border through empty pixels is inside."""
    h, w = mask.shape
    outside = np.zeros_like(mask, dtype=bool)
    queue = deque()
    for y in range(h):
        for x in (0, w - 1):
            if not mask[y, x] and not outside[y, x]:
                outside[y, x] = True
                queue.append((y, x))
    for x in range(w):
        for y in (0, h - 1):
            if not mask[y, x] and not outside[y, x]:
                outside[y, x] = True
                queue.append((y, x))
    while queue:
        y, x = queue.popleft()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and not mask[ny, nx] and not outside[ny, nx]:
                outside[ny, nx] = True
                queue.append((ny, nx))
    return ~outside


def motion_alpha(
    frame: np.ndarray, rest: np.ndarray, threshold: float, foreign: np.ndarray, part: str
) -> np.ndarray:
    boy = part == "boy"
    h, w = rest.shape[:2]
    moved = np.abs(frame - rest).max(axis=2) > threshold
    if boy:
        edge = 3
        moved[:edge, :] = moved[-edge:, :] = False
        moved[:, :edge] = moved[:, -edge:] = False
    # Join the speckles of one change (an eye, a page) into one area.
    img = Image.fromarray(moved.astype(np.uint8) * 255)
    joined = np.asarray(img.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(3))) > 0
    areas = components(joined)
    if not areas:
        return np.zeros((h, w), dtype=np.uint8)
    largest = max(int(a.sum()) for a in areas)
    keep = np.zeros_like(joined)
    for a in areas:
        ys, xs = np.nonzero(a)
        cy, cx = ys.mean() / h, xs.mean() / w
        central = 0.12 < cx < 0.88 and 0.05 < cy < 0.9
        big = a.sum() >= max(12, (0.2 if boy else 0.05) * largest)
        if big and (central or not boy):
            keep |= a
    keep = fill_holes(keep)
    soft = Image.fromarray(keep.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3))
    alpha = np.asarray(soft.filter(ImageFilter.GaussianBlur(1.4 if boy else 2.2))).astype(np.float32)
    if not boy:
        return (alpha * (1.0 - foreign)).astype(np.uint8)
    # Only around the head, hands and book: a soft ellipse. Outside it the
    # frames carry the generator's blocks where the picture has a firefly.
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.sqrt(((xx / w - 0.45) / 0.42) ** 2 + ((yy / h - 0.45) / 0.5) ** 2)
    roi = np.clip((1.0 - r) / 0.15, 0, 1)
    return (alpha * roi * (1.0 - foreign)).astype(np.uint8)


def fit_variant(variant: str, part: str) -> None:
    spec = RECTS[variant][part]
    fw, fh = spec["frame_px"]
    frames, gutter = spec["frames"], spec["gutter_px"]
    picture = Image.open(ROOT / f"public/bg/{variant}.webp").convert("RGB")
    W, H = picture.size
    box = (
        spec["left"] * W / 100,
        spec["top"] * H / 100,
        (spec["left"] + spec["width"]) * W / 100,
        (spec["top"] + spec["height"]) * H / 100,
    )
    under = np.asarray(
        picture.resize((fw, fh), Image.LANCZOS, box=box), dtype=np.float32
    )

    sheet = Image.open(ORIG / f"{variant}-{part}.webp").convert("RGB")
    raw = [
        np.asarray(sheet.crop((k * (fw + gutter), 0, k * (fw + gutter) + fw, fh)), dtype=np.float32)
        for k in range(frames)
    ]

    # Tone: per channel, frame 1 → the picture under it (least squares).
    gain, offset = np.ones(3), np.zeros(3)
    for c in range(3):
        x, y = raw[0][..., c].ravel(), under[..., c].ravel()
        a = np.vstack([x, np.ones_like(x)]).T
        gain[c], offset[c] = np.linalg.lstsq(a, y, rcond=None)[0]
    fitted = [np.clip(f * gain + offset, 0, 255) for f in raw]

    # Motion, not difference from the picture: compare each frame with the rest pose.
    threshold = 24.0
    # Where even the rest pose is not the picture (a firefly the frames lack,
    # the generator's blocks), the picture always wins.
    off = (np.abs(fitted[0] - under).max(axis=2) > 48).astype(np.uint8) * 255
    off_img = Image.fromarray(off).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    foreign = np.asarray(off_img).astype(np.float32) / 255
    out = Image.new("RGBA", sheet.size, (0, 0, 0, 0))
    drawn = []
    for k, f in enumerate(fitted):
        if k == 0:
            alpha = np.zeros((fh, fw), dtype=np.uint8)
        else:
            alpha = motion_alpha(raw[k], raw[0], threshold, foreign, part)
        drawn.append(int((alpha > 8).sum()))
        rgba = np.dstack([f.astype(np.uint8), alpha])
        out.paste(Image.fromarray(rgba), (k * (fw + gutter), 0))

    target = SCENE / f"{variant}-{part}.webp"
    # The boy is small: lossless. The tree's leaves are large: lossy colour,
    # exact alpha (the rest frame stays fully transparent either way).
    if part == "boy":
        out.save(target, "WEBP", lossless=True, method=6)
    else:
        out.save(target, "WEBP", quality=88, alpha_quality=100, method=6)
    print(
        f"{variant}-{part}: gain {np.round(gain, 3)} offset {np.round(offset, 1)} "
        f"motion>{threshold:.0f}, drawn px per frame {drawn}, {target.stat().st_size // 1024} KB"
    )


for v in RECTS:
    for part in ("boy", "tree"):
        fit_variant(v, part)
