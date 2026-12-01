# The New trysoup.dev

A new website for Soup: one page that explains the company, maps every Soup project and answers
"can I use it today?", plus a page per project. Everything is rendered from `site.json`.

![Home page hero, day theme](docs/hero-day.webp)

**Live copy:** https://abbbrrdev.github.io/soup-landing/

## Build

```sh
npm ci && npm run build        # → dist/
npm run zip                    # → dist.zip (index.html at the root of the archive)
```

Check it the way the judges do, on a plain static server with no rewrites:

```sh
cd dist && python3 -m http.server 8000
# http://127.0.0.1:8000/  and  http://127.0.0.1:8000/#/projects/soup-cli
```

To try other data, replace `dist/site.json` (for example with `site.stress.json`). The build uses
relative paths (`base: './'`) and hash routing, so it also works from a subfolder such as GitHub Pages.

## Tests

- `npm test` — Vitest unit tests: data normalization, `safeUrl`, search and filters, routing,
  key-number parsing, grouping on the home page.
- `npm run test:e2e` — builds, then runs Playwright against `dist/` on three data sets (`site.json`,
  `site.stress.json` and a generated 40-project set) at 360, 768 and 1440 px. It checks the automatic
  gate of the brief (every project rendered, no JS errors, no requests outside 127.0.0.1, HTML and
  `javascript:` links in the data stay inert, no horizontal scroll, no `null`/`undefined` on screen),
  search and filters, keyboard focus and navigation, and the size limits.

## Notes

**Who it is for.** Anyone who lands on trysoup.dev, not only ML engineers: a founder, a student, a
journalist. In ten seconds they should know what Soup is, and after one scroll be able to tell, for
every project, what it does, who it is for and whether they can use it today. Developers find the
install command and docs one click deeper.

**Main decisions.**

- The hero is a living scene that says "on your own hardware" without words: a workshop with a
  computer in the Kazakh steppe, and a boy in a takiya learning from a book under a tree, the way
  Soup teaches a model. It loads after the content and stops for reduced motion.
- Right under it is a map: the company in the centre, every project around it with a status colour,
  and a count ("1 available today · 2 in beta"). It scales to 40 projects: ring, chips, status bar.
- Status is said in plain words ("Ready to use today", "Not available yet") and repeated on every card
  as "Can I use it?".
- The data is untrusted: any field may be missing, very long, right-to-left or contain HTML.
  Playwright checks the brief's gate on three data sets at three widths.

**What next.** A short "how it works" strip per project (teach → check → run), real screenshots from
the data, and a preview page so the team can check a new site.json before publishing.

**How AI was used.** I set the plan, the design direction and the acceptance checks. Claude Code wrote
most of the code; a second Claude chat reviewed every build in a browser and wrote the fix lists. The
landscape and scene sprites were generated with OpenAI Codex, then cut, aligned and compressed with
scripts.

## Data handling

- **Normalization** (`src/data/normalize.ts`). Missing, `null`, `""` and `[]` all mean "not there",
  and the block is simply not shown. A project needs `id`, `name` and `status`; records without them
  and duplicate ids are skipped. Tags are de-duplicated, a parent that points to itself or to an
  unknown id is ignored, and unknown statuses are shown as given.
- **Text is text.** Data is rendered through React only (no `dangerouslySetInnerHTML`), so HTML in
  the data shows as characters. Text uses `dir="auto"` for right-to-left scripts.
- **Links** (`src/lib/safeUrl.ts`). Only `http:`, `https:` and `mailto:` become links; anything else
  (`javascript:`, `data:`, …) is shown as plain text.
- **Images** (`src/lib/resolveAsset.ts`). Only images on the same origin as the page are loaded, that
  is, paths relative to `site.json`. The brief forbids any request outside 127.0.0.1 while the page
  loads, and the page has no reliable way to tell a judging run from a real one. So an image on
  another host is never requested: the project page still shows the field, as an "Open image ↗" link
  in Details (or as plain text if the URL is not `http(s)`). A missing local file removes the image
  block without leaving a gap.

## Third-party

- **Fonts** (SIL OFL 1.1): Inter and Space Mono, self-hosted. Files in `src/assets/fonts/`, license
  in `public/licenses/fonts-OFL.txt`.
- **Stickers**: Soup community Telegram sticker pack (@souptasterschat), used with the organizers'
  permission. Files in `public/stickers/`, built from `assets-src/stickers/` by
  `npm run build:stickers` (ffmpeg + cwebp).
- **Hero background and scene sprites** (landscape, clouds, tree, boy, grass, leaves, bird): original
  images generated with OpenAI Codex, owned by the author. Files in `public/bg/` (the full-size PNG
  sources are kept outside the repo).
- **Pixel dividers and icons**: original artwork drawn in code for this site.
