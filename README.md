# The New trysoup.dev

A company website rendered entirely from one `site.json`: a home page that explains the company and
answers "can I use it today?" for every project, and a page per project.

![Home page hero, day and night themes](docs/hero.webp)

**Live:** https://abbbrrdev.github.io/soup-landing/ · **Release:** [`submission`](https://github.com/abbbrrdev/soup-landing/releases/tag/submission) (`dist.zip`)

## Highlights

- **Data-driven.** Swap `site.json` for any company with 1–40 projects; nothing about Soup lives in
  the code. Layouts adapt: a ring of projects or a grid, chapters for all or for featured ones.
- **Resilient to bad data.** Missing, empty, very long, right-to-left or HTML-laden fields, unknown
  statuses, dangling parents and unsafe links all render safely.
- **Offline, zero external requests.** Fonts and images are self-hosted; nothing is fetched from
  another host, ever.
- **Accessible.** Lighthouse Accessibility 100, full keyboard support with a visible focus ring,
  `prefers-reduced-motion` turns every animation off, decorative layers are `aria-hidden`.
- **Fast.** First visit ≈ 0.6–0.8 MB in all, deferred parts included (budget 1.5 MB); `dist` 4.6 MB.
  Lighthouse mobile Performance ≈ 89–90.
- **Tested.** 76 unit tests and 76 end-to-end tests on three data sets × three widths.

## Quick start

Build in one command: `npm ci && npm run build` (→ `dist/`).

```sh
npm ci
npm run dev     # http://localhost:5173 (add ?data=site.stress.json to try other data)
npm run build   # → dist/
npm run zip     # → dist.zip, index.html at the root of the archive
```

The build is plain static files with relative paths and hash routing. Serve it with no rewrites:

```sh
cd dist && python3 -m http.server 8000
# http://127.0.0.1:8000/  and  http://127.0.0.1:8000/#/projects/soup-cli
```

To show another company, replace `dist/site.json` (for example with `site.stress.json`).

## Project structure

```
src/
  data/         load and normalize site.json into typed, trusted values
  routing/      a small hash router: #/ and #/projects/<id>
  lib/          pure logic: status words, grouping, search, safe URLs, dates
    home/       view models for the home page sections
    fx/         visual effects: pixel dissolve, reveal on scroll, theme switch, static mode
  components/   shared UI: nav, footer, hero scene, cards, terminal, link lists
  pages/        HomePage, project/ (one file per section), not found, load error
    home/       the home page sections
  styles/       tokens, global styles, self-hosted fonts, generated masks
tests/e2e/      Playwright specs and the static server they run against
scripts/        build helpers and asset generators (see Scripts)
assets-src/     sources of generated assets (stickers, scene animation sheets)
```

## How data is handled

- **Normalization** (`src/data/normalize.ts`). Missing, `null`, `""` and `[]` all mean "not there",
  and the block is not shown. A project needs `id`, `name` and `status`; records without them and
  duplicate ids are skipped. Tags are de-duplicated, a self- or unknown parent is ignored, unknown
  statuses are shown as given.
- **Text is text.** Data goes through React only (no `dangerouslySetInnerHTML`), so HTML shows as
  characters; text uses `dir="auto"` for right-to-left scripts.
- **Links** (`src/lib/safeUrl.ts`). Only `http:`, `https:` and `mailto:` become links; anything
  else (`javascript:`, `data:`, …) is shown as plain text.
- **Images** (`src/lib/resolveAsset.ts`). Only images on the page's own origin (paths relative to
  `site.json`) are loaded. An image on another host is never requested: the project page offers it
  as an "Open image ↗" link instead. A missing local file removes the image block without a gap.
- **Content-Security-Policy.** The build ships a strict CSP `<meta>`: same-origin only, no inline
  script except the theme snippet (allowed by a SHA-256 computed at build time), `object-src 'none'`.

## Testing

```sh
npm test           # Vitest: normalization, safeUrl, routing, search and filters, view models, dates
npm run test:e2e   # builds, then Playwright on dist/
npm run lint       # ESLint (with sorted imports) · npx tsc -b for types
```

The end-to-end suite serves `dist/` as plain static files with `site.json`, `site.stress.json`, a
generated 40-project set, a set with only the required fields (`tests/data/site.minimal.json`) and a
partly filled one (`tests/data/site.partial.json`), at 360, 768 and 1440 px. It checks that the
company and every project render, that no section, card or block is empty whatever the data leaves
out, no JS errors, no failed or external requests, inert HTML and `javascript:` links, no horizontal
scroll, no `null`/`undefined` on screen, size budgets, search and filters, keyboard focus, the dark
theme (no light seams), the theme switch, the opening animation and the hero cards.

## Notes

**Who it is for.** Anyone who lands on trysoup.dev, not only ML engineers: a founder, a student, a
journalist. In ten seconds they should know what Soup is; after one scroll they can tell, for every
project, what it does, who it is for and whether they can use it today. Developers find the install
command one click deeper.

**Main decisions.**

- A short opening (0.8 s, once per visit) forms the company name from pixels, then the hero: a
  living scene that says "on your own hardware" without words — a workshop in the Kazakh steppe, its
  projects on cards above the roof, and a boy learning from a book under a tree, the way Soup teaches
  a model. On phones the cards become compact chips.
- Below it, a map: the company in the centre, every project around it with a status colour. It
  scales to 40 projects.
- Status is said in plain words ("Ready to use today", "Not available yet") on every card.
- The data is untrusted: every field may be missing, very long, right-to-left or contain HTML.
- Motion is optional: reduced motion, print and screenshots get a calm, complete page.
- Effects mode: `?fx=lite` or `?fx=full` forces it for the tab; `?fx=debug` logs which mode was
  chosen and why (one `console.info` line).

**What next.** A "how it works" strip per project (teach → check → run), real screenshots from the
data, and a preview page to check a new site.json before publishing.

**How AI was used.** I set the plan, the design direction and the acceptance checks. Claude Code wrote
most of the code; a second Claude chat reviewed every build in a browser and wrote the fix lists. The
landscape and scene sprites were generated with OpenAI Codex, then cut, aligned and compressed with
scripts.

## Scripts

| Command                  | What it does                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------ |
| `npm run zip`            | Builds and packs `dist/` into `dist.zip` (`scripts/make-zip.mjs`, no dependencies)               |
| `npm run gen:stress40`   | Writes `site.synthetic40.json`, 40 generated projects for layout tests                           |
| `npm run build:stickers` | Still WebP + animated WebM stickers from `assets-src/stickers/` (needs ffmpeg, cwebp)            |
| `npm run fit:scene`      | Fits the hero's animation sheets to the picture, so patches have no seam (Python, Pillow, numpy) |
| `npm run gen:stars`      | Writes `src/styles/nightStars.css`: pixel star tiles for the night scene                         |
| `npm run gen:noise`      | Writes `src/styles/noise.css`: the noise tiles of the pixel masks                                |
| `npm run gen:edge`       | Writes `src/styles/ragged.css`: the torn pixel edge of panels                                    |

## Third-party

- **Fonts** (SIL OFL 1.1): Inter and Space Mono, self-hosted. Files in `src/assets/fonts/`, license
  in `public/licenses/fonts-OFL.txt`.
- **Stickers**: Soup community Telegram sticker pack (@souptasterschat), used with the organizers'
  permission. Files in `public/stickers/`, built from `assets-src/stickers/` by
  `npm run build:stickers` (ffmpeg + cwebp).
- **Hero background and scene sprites** (landscape, clouds, tree, boy, leaves, bird): original images
  generated with OpenAI Codex, owned by the author. Files in `public/bg/` (the full-size PNG sources
  are kept outside the repo).
- **Pixel dividers and icons**: original artwork drawn in code for this site.
- **Simple Icons** (CC0 1.0): the official brand logos on links (GitHub, Discord, Telegram, YouTube,
  X, PyPI, Product Hunt), their SVG paths imported as is from the `simple-icons` package. LinkedIn is
  not in Simple Icons (removed at the brand's request), so its links get their kind's icon.
- **Lucide** (ISC): the other link icons (globe, book, download, document, play, chat, people,
  envelope, link), imported as is from the `lucide` package; license in
  `public/licenses/lucide-ISC.txt`.
