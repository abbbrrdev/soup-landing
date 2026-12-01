import manifest from '../../public/decor/manifest.json';

/**
 * Decorative pictures in public/decor/. Only files listed in its
 * manifest.json are ever referenced, so a missing file is never requested
 * (the gate counts failed requests to files of the build). Every name has a
 * .webp; `avif: true` means a smaller .avif sits next to it.
 */

interface ManifestFile {
  w: number;
  h: number;
  avif?: boolean;
  /** Tiny blurred preview as a data: URI, shown until the picture loads. */
  lqip?: string;
}

export interface DecorImage {
  name: string;
  webp: string;
  avif: string | undefined;
  width: number;
  height: number;
  lqip: string | undefined;
}

const FILES: Record<string, ManifestFile> = manifest.files;

export function decor(name: string): DecorImage | undefined {
  const file = FILES[name];
  if (!file) return undefined;
  return {
    name,
    webp: `./decor/${name}.webp`,
    avif: file.avif ? `./decor/${name}.avif` : undefined,
    width: file.w,
    height: file.h,
    lqip: file.lqip?.startsWith('data:image/') ? file.lqip : undefined,
  };
}

/** The n-th (0-based) of the numbered files `prefix-1`, `prefix-2`, … that exist, cycling. */
export function decorCycle(prefix: string, n: number): DecorImage | undefined {
  const names = Object.keys(FILES)
    .filter((k) => new RegExp(`^${prefix}-\\d+$`).test(k))
    .sort((a, b) => Number(a.split('-').pop()) - Number(b.split('-').pop()));
  const name = names.length > 0 ? names[n % names.length] : undefined;
  return name ? decor(name) : undefined;
}

/** Every existing file whose name starts with `prefix-`, in manifest order. */
export function decorList(prefix: string): DecorImage[] {
  return Object.keys(FILES)
    .filter((k) => k.startsWith(`${prefix}-`))
    .map((k) => decor(k))
    .filter((d): d is DecorImage => d !== undefined);
}
