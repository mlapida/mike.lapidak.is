# mike.lapidak.is · Agent guidance

Personal/professional site for Mike Lapidakis. Static Astro 7 site deployed to Cloudflare Pages.

> **Design rules:** Before adding a component, writing copy, or making a visual change, read `docs/design.md`. It documents voice/tone, type/color/spacing/shadow conventions, hover patterns, the polaroid one-off rule, iconography limits, the iOS Safari safe-area pitfalls, and the no-em-dash rule. Tokens live in `src/styles/global.css`; design *decisions* live in `docs/design.md`.

## Code Review Rules

Review the changed behavior and identify concrete regressions with a failure
scenario, affected lines, and impact. Prioritize correctness and security.
The build/test workflow handles deterministic checks; report which checks
actually ran and any limits on verification.

- Preserve the publication boundary: only published posts produce public
  detail routes, markdown companions, RSS entries, and writing feeds. Drafts
  and ideas must not be published by the site; required publication dates
  come from the content schema.
- Preserve image contracts: body-image URLs remain stable for markdown
  companions, while feature images use the Astro pipeline for rendered
  pages, social metadata, and RSS. Keep the frontmatter-to-asset mapping
  intact and avoid broken or mismatched image references.
- For UI changes, check `docs/design.md` and the relevant architecture below.
  Keep scripts inside the Base slot, preserve the body background and grain
  behavior needed by iOS safe-area painting, and keep hover effects gated
  for devices that support hover.

## Validation

Use Node 24 for the CI environment. Install locked dependencies with
`npm ci`, then run `npm run test:ci` for a full Astro build and every unit
and output test. In Codex cloud, use
`npm ci --cache /workspace/.npm-cache` if the home directory is read-only.
The build fetches public photo images from Glass's CDN (`cdn.glass.photo`), so
it needs network access. Photo sync and image migration scripts are content
maintenance tools and are not part of build/test validation.

Native Codex review setup and its activation checklist are documented in
`docs/code-review.md`. The repository guidance does not enable that service.

## Stack

- **Astro 7** (static output, no adapter). Uses `unified()` from `@astrojs/markdown-remark` for the rehype image plugin and `compressHTML: true` to preserve HTML-aware inline spacing.
- **Tailwind CSS v4** via `@tailwindcss/vite` Vite plugin
- **@astrojs/sitemap** · auto-generates `sitemap-index.xml` + `sitemap-0.xml` at build
- **@astrojs/rss** · generates `/rss.xml` from the posts content collection at build
- **Leaflet** · GPS mini-map on photo detail pages (only for photos with a GPS override)
- **Content Collections** · photos in `src/content/photos/*.md` and posts in `src/content/posts/*.md`

## Dev Server

```bash
astro dev --host 0.0.0.0 --port 4321
```

Accessible via Tailscale at port 4321. `vite.server.allowedHosts: ['.ts.net']` is set in `astro.config.mjs` so any `*.ts.net` Tailscale hostname is allowed past Vite's host block.

## Key Files

| File | Purpose |
|------|---------|
| `astro.config.mjs` | Vite Tailwind plugin, sitemap integration (excludes `.md`, `/llms.txt`, `/rss.xml`), `site` URL, static output, Tailscale allowedHosts |
| `src/styles/global.css` | CSS custom properties palette · retheme by editing `:root {}` block |
| `src/layouts/Base.astro` | Base layout, OG/Twitter meta, JSON-LD slot, RSS auto-discovery `<link rel="alternate">`, Google Fonts |
| `src/config/site.ts` | Single source of truth: site metadata, `socials`, `heroSocials`, `footerSocials` |
| `src/components/Nav.astro` | Sticky nav (`position: sticky; top: 0`), solid paper background, active page dot, split LAP mark (inline SVG, band aligns on hover) |
| `src/components/Footer.astro` | Social links from `footerSocials`, RSS link, copyright |
| `src/pages/index.astro` | Homepage: hero + Writing feed (latest 5 from local posts collection, square thumbnails) + section cards |
| `src/pages/photography.astro` | Justified-row photo grid + collection stack cards |
| `src/pages/photography/[slug].astro` | Per-photo detail page: split layout, EXIF, Leaflet map, prev/next |
| `src/pages/photography/collection/[slug].astro` | Per-collection grid page with justified row layout |
| `src/pages/work.astro` | Professional background + Spotlight (AWS publications) |
| `src/pages/posts/[...page].astro` | `/posts/` Writing index, paginated at 10/page, grouped by year within each page, square thumbnails, RSS callout in header, simple text-style pager |
| `src/pages/posts/[slug].astro` | Per-post detail: hero feature image, ~42rem editorial column, Article JSON-LD, prev/next pager, tags |
| `src/pages/posts/[slug].md.ts` | Raw markdown source endpoint per published post (`/posts/<slug>.md`) |
| `src/pages/rss.xml.ts` | RSS 2.0 feed at `/rss.xml`; descriptions, pubDates, categories from tags, feature-image enclosures |
| `src/pages/llms.txt.ts` | `/llms.txt` per llmstxt.org; pulls posts from the collection and spotlight publications from `src/data/work.ts` |
| `src/content.config.ts` | Photo + post collection schemas (Content Layer API: `glob` loader, `z` from `astro/zod`) |
| `src/index.ts` | Cloudflare Worker handler · `/api/health` + `/api/contact` placeholder endpoints |

## Editable Content Files

These files contain site content and can be edited independently of the Astro templates. Modifying them does not require understanding the page layout or component code.

| File | What to edit |
|------|-------------|
| `src/config/site.ts` | Name, URL, description, role, bio, all social links, `heroSocials`, `footerSocials` subsets |
| `src/data/work.ts` | Work experience entries, spotlight publications, talks, skill groups |
| `src/content/photos/*.md` | Per-photo frontmatter · generated from Glass by `scripts/sync-glass.mjs`; manual edits are overwritten, use `src/data/photo-overrides.json` |
| `src/content/posts/*.md` | Per-post markdown + frontmatter (see schema below). Hand-edited or imported via the migration scripts. |
| `public/profile.jpg` | Profile photo shown on homepage hero |
| `public/social-card.jpg` | Default OG/Twitter card image (generated by `scripts/build-brand-assets.mjs`: split LAP mark + long-form name on paper, 1200x630) |
| `public/post-images/<slug>/*` | Body images referenced by post markdown (stable URLs for the `.md` companion routes) |
| `src/assets/post-images/<slug>/feature.<ext>` | Feature/hero images · run through Astro's image pipeline |
| `public/robots.txt` | Crawler rules |

**Template files** (layout, components, pages) live in `src/layouts/`, `src/components/`, and `src/pages/`. Edit these only when changing site structure or design.

> **`/llms.txt` is an Astro endpoint** at `src/pages/llms.txt.ts`. It pulls posts from the `posts` content collection and spotlight publications from `src/data/work.ts` at build time. Hand-edit only when changing the static prose (bio paragraph, page descriptions, "Elsewhere" links). Post additions and publication updates flow automatically. The endpoint also lists the RSS feed under "Optional".

## Content Details

### Photos

`src/content/photos/*.md` · frontmatter fields:
`title`, `date`, `location`?, `gps.{lat,lng}`?, `camera`, `lens`, `aperture`, `shutter`, `iso`, `focalLength`, `image`, `imgWidth`, `imgHeight`, `featured`, `orientation`, `collection`, `glassId`, `glassUrl`

**Images:** Hotlinked from Glass's CDN (`cdn.glass.photo`, the 3072px rendition). Astro fetches them at build time and generates WebP variants into `dist/_astro/`, so end users never hit Glass's CDN for images (only `og:image` points at it). `astro.config.mjs` `image.domains` must include `cdn.glass.photo`.

**Profile photo:** `public/profile.jpg`

### Posts

`src/content/posts/*.md` · schema in `src/content.config.ts`:

| Field | Type | Notes |
|------|------|------|
| `type` | literal `'post'` | required |
| `status` | enum: `idea` / `draft` / `published` | only `published` renders public routes; `draft` posts stay in the repo but produce no `/posts/<slug>/` route |
| `title` | string | required |
| `description` | string | optional, used as lede + meta description |
| `publish_date` | date | required for `published` posts; coerced from string |
| `modified_date` | date | optional |
| `slug` | string | required, kebab-case, used as the URL segment |
| `author` | string | defaults to `Mike Lapidakis` |
| `word_count` | int | optional, used to compute read-time |
| `feature_image` | string path | optional, e.g. `/post-images/<slug>/feature.jpg` |
| `ghost_id`, `updated_at` | string | optional, preserved from Ghost imports |
| `tags` | string[] | optional |

**Body images** live at `public/post-images/<slug>/<filename>` (stable URLs so the `/posts/<slug>.md` companion routes keep working; a rehype plugin at `src/lib/rehype-post-images.mjs` adds width/height + lazy loading at build). **Feature/hero images** live at `src/assets/post-images/<slug>/feature.<ext>` and run through Astro's image pipeline; `src/lib/feature-images.ts` maps the frontmatter `feature_image` path (still `/post-images/<slug>/feature.<ext>`, used as an identifier) to the imported asset. The detail page renders the feature image at the top of the article (16:9, `object-fit: cover`); OG/Twitter, Article JSON-LD, and the RSS enclosure share one pipeline-generated 1200px JPEG.

**Slug note:** all post slugs are path-preserving from the original empty.coffee URLs **except** `nextdns-cacheing-unifi-dream-machine` → `nextdns-caching-unifi-dream-machine` (typo correction). When configuring the empty.coffee → mike.lapidak.is 301 redirects, that one URL needs an explicit remap.

## Photo Sync Pipeline

Photos come from the public Glass profile [glass.photo/lap](https://glass.photo/lap). `scripts/sync-glass.mjs` (`npm run sync`, `npm run sync:dry`) needs no credentials:

1. Reads the profile RSS feed `https://glass.photo/lap/rss` for the list of photos
2. Fetches each photo page and reads the `post` object from its Next.js `__NEXT_DATA__` (EXIF, original size, series, CDN renditions)
3. Merges hand-written overrides from `src/data/photo-overrides.json`
4. Writes `src/content/photos/{slug}.md`; removes `.md` files for photos no longer on Glass
5. Does **not** commit or push by itself

**Automation:** `.github/workflows/sync-photos.yml` runs the sync daily at 13:17 UTC (and on demand from the Actions tab). If photos changed, it runs `npm run test:ci` and pushes a `content(photos): sync from Glass (+added ~updated -removed)` commit straight to `main`, which triggers the Pages deploy. A red run means Glass was unreachable, its markup changed, the mass-delete guard tripped, or the build/tests failed; nothing is pushed in that case. Override edits are picked up on the next daily run, or run the sync locally and commit.

**Collections** are Glass **series** (hidden series are ignored). Photos outside a series are singles.

**Titles** come from the Glass caption; a leading `M/D/YYYY - ` prefix is stripped and empty / "Untitled photo" captions become `Untitled`. **Dates** are the EXIF capture day (Glass marks camera-local time with `Z`, so the date part is the local day), falling back to the upload time.

**Slugs** are the lowercased Glass ID (`glass.photo/lap/4oT1QWxlokc0CziyCWKvMN` → `/photography/4ot1qwxlokc0cziycwkvmn`), so renaming a photo on Glass never changes its URL. Astro's glob loader lowercases content IDs, so file names are written lowercase to match; the sync fails if two IDs would collide.

**Location/GPS:** Glass exposes neither. Add them in `src/data/photo-overrides.json`, keyed by series title or Glass ID (photo beats series beats Glass), then re-run the sync:

```json
{
  "series": { "The Winter Hunt": { "location": "Colorado, USA" } },
  "photos": { "4oT1QWxlokc0CziyCWKvMN": { "location": "Sydney, Australia", "gps": { "lat": -33.86, "lng": 151.21 } } }
}
```

Overrides can also set `title`, `featured` and `collection`. The sync warns about overrides that match nothing.

**Safety:** the sync refuses to delete more than half of the Glass-managed photos in one run (guards against a truncated feed) unless `--allow-mass-delete` is passed. If Glass changes its page markup, the sync fails loudly rather than writing partial data.

## Post Image Pipeline

`scripts/migrate-post-images.mjs` is the body-image migration tool: scans `src/content/posts/*.md` for markdown image references to `media.empty.coffee` or `storage.ghost.io`, downloads them to `public/post-images/<slug>/<filename>`, and rewrites the markdown URLs to the local path. Idempotent. Flags: `--dry-run`.

The original feature/hero images were imported via a one-shot script (deleted after use). Future post additions should commit feature images to `src/assets/post-images/<slug>/feature.<ext>` and reference them via the `feature_image` frontmatter field (which keeps the `/post-images/<slug>/feature.<ext>` path format as an identifier). Oversized body screenshots should be WebP; the 2022-23 CleanShot PNGs were batch-converted (38 files, 57.5 MB to 3.6 MB).

## Photography Architecture

- Photo grid uses a **justified row layout**: greedy packing algorithm in client-side JS, `data-aspect` attribute on each item computed from `imgWidth`/`imgHeight`. Script runs on load + debounced resize.
- **Critical:** after setting `el.style.width` and `el.style.height`, the justify script must also set `el.style.flexGrow = '0'` · otherwise `flex-grow: 1` (CSS fallback) overrides the explicit width and stretches photos.
- `collectionSlug(name)` utility is exported from `collection/[slug].astro` and imported by `[slug].astro` for breadcrumb links.
- Collection cards on the photography page show a stacked photo preview (3 images with CSS rotation/transform).
- Photo slugs: `photo.id` does **not** include the `.md` extension (Content Layer API with `glob` loader strips it). Any `.replace(/\.md$/, '')` calls are harmless no-ops.

## Posts Architecture

- `/posts/` is paginated via `src/pages/posts/[...page].astro` with Astro's `paginate()` helper at **10 posts per page**. Page 1 lives at `/posts/`, page 2 at `/posts/2/`, etc.
- Year groups (`<h2 class="posts__year">{year}</h2>`) are computed **per page** from `page.data`, so a year that straddles two pages will repeat its header on both.
- Each list row is a grid of `[thumbnail | body]` with a single tag chip in the meta line. Date column dropped in favor of an inline meta line.
- Detail pages render a hero image above the meta/title when `feature_image` is set; absent feature_image falls back to no hero.
- Pager is a plain three-column grid (`prev | counter | next`) · no boxed buttons, just text-style links.
- The `posts__header` uses the same `page-header` pattern as `/work` and `/photography` (border-bottom hairline, large italic title, eyebrow row with the page label and an RSS callout, page-desc max 480px).

## Site Config

`src/config/site.ts` exports:
- `site` · name, url, description, role, bio
- `socials` · full list of social links
- `heroSocials` · homepage hero links: Threads, X, LinkedIn, GitHub, glass (in that order)
- `footerSocials` · the same five social links; the footer also includes RSS

## Fonts

Both ship via the Adobe Fonts kit `mjy4jau`:

- **Display + body:** Parisine (`parisine-std`) — humanist sans designed for the Paris Métro signage system. Used at 400 and 700, the only weights the kit serves.
- **Italic accent:** Adobe Caslon Pro Italic (`adobe-caslon-pro`). Pull-quotes, year labels, blockquotes, photo captions. Never roman, never body. Falls back to `'Big Caslon', 'Hoefler Text', Georgia, serif` if the kit fails to load.

Loaded via `<link rel="stylesheet" href="https://use.typekit.net/mjy4jau.css">` in `Base.astro`. CSS variables in `global.css`: `--font-display`, `--font-body`, `--font-accent`. Sizes come from the ten `--text-*` roles and weights from `--weight-regular` / `--weight-bold` (see `docs/design.md`).

## Color System

All colors are CSS custom properties in `src/styles/global.css`:
- `--color-bg` · page background (also painted by iOS Safari into the safe-area zone above the layout viewport — body must keep its background-color set, see the Nav section)
- `--color-surface` / `--color-border` · cards, dividers
- `--color-text` / `--color-text-muted`
- `--color-accent` / `--color-accent-hover` · forest green `#3a6347`

Each semantic token is defined once with `light-dark()`; `color-scheme` (OS default, pinned by `data-theme`) picks the side.

## SEO

- `astro.config.mjs` has `site: 'https://mike.lapidak.is'` · enables `Astro.site` and sitemap URLs
- Sitemap excludes `.md` companion routes, `/llms.txt`, and `/rss.xml` via the `filter` option to avoid duplicate-content competition
- `public/_headers` sends `X-Robots-Tag: noindex` on `/posts/*.md` and `/llms.txt` so crawlers drop them while LLMs and direct fetchers still see them
- `Base.astro` accepts an optional `image` prop (post detail pages pass `feature_image`); emits full OG + Twitter Card meta, `author` meta, `rel="sitemap"` link, and `<link rel="alternate" type="application/rss+xml" href="/rss.xml">` for feed auto-discovery
- `public/robots.txt` · `Allow: *` with sitemap pointer
- Page title separator is `·` (middle dot), not the em-dash character. The "no em-dashes in user-facing copy" rule is enforced by `tests/build/meta.test.ts` (sweep test scans every rendered `<title>` for `[—–]`).

## RSS Feed

`/rss.xml` (RSS 2.0) is generated at build by `src/pages/rss.xml.ts` from the published `posts` collection.

- Items: title, link, pubDate (publish_date), description, author, categories from tags (excluding `empty-coffee`/`published`/`draft`/`idea`), and an `<enclosure>` pointing at the feature image when present (mime `image/jpeg` or `image/png`).
- Sorted newest first.
- Auto-discovery via `<link rel="alternate" type="application/rss+xml" href="/rss.xml">` in `Base.astro`.
- Linked from the footer (`Footer.astro`) as plain text "RSS".
- Listed in `llms.txt` under "Optional".
- Excluded from the sitemap.

## LLM-readable Routes

- `/llms.txt` · site summary per llmstxt.org spec, generated from `src/pages/llms.txt.ts` at build (pulls posts + spotlight + RSS reference).
- `/posts/<slug>.md` · markdown source per post via `src/pages/posts/[slug].md.ts`. Strips the duplicate H1+blockquote that's pre-baked in the body, prepends a clean header (title, description, date, read time, tags, source URL).
- Both noindexed for search engines; both fetchable by anyone with the URL.
- Homepage: Person JSON-LD (`schema.org/Person`) with `sameAs` social URLs.
- Photo detail pages: Photograph JSON-LD (`schema.org/Photograph`) with absolute `contentUrl`, GPS `GeoCoordinates`, creator.
- Post detail pages: Article JSON-LD (`schema.org/Article`) with headline, url, datePublished, modified date, image (when `feature_image` is set), author, publisher.
- Photo page descriptions: `"Title · Location · Date · Camera"`.

## Deployment

- Build: `npm run build` → output: `./dist`
- Cloudflare Pages: build command `npm run build`, output directory `dist`, Node 22.12.0 or newer
- `wrangler.toml` present
- Deploy branch: `main` → production at `mike.lapidak.is`
- Branch builds: every pushed branch gets a preview at `<branch>.mike-lapidak-is.pages.dev`

## Astro Script Rules

- `<script>` tags **must be inside** the `<Base>` component slot · placing them after `</Base>` puts them outside `<html>`
- Scripts run as ES modules (`type="module"`) · automatically deferred, DOM is ready when they execute
- Use frontmatter `import '../styles/global.css'` in layouts, not `<style is:global>@import`
- JSON-LD: use `<script type="application/ld+json" set:html={JSON.stringify(data)} />` inside Base slot
- `getStaticPaths` runs in an isolated scope at build · it cannot reference module-level frontmatter constants. Inline values like `pageSize: 10` directly in the call rather than referencing a const declared above the function.

## Touch / Hover

All `:hover` rules are wrapped in `@media (hover: hover)` sitewide to prevent double-tap issues on touch devices.

## Nav

`position: sticky; top: 0`, solid `var(--color-bg)` background, hairline border-bottom. Plain — no `viewport-fit=cover`, no env-based padding, no JS measurement.

The brand link is the split LAP mark (inline SVG). Below `28rem` the Home link is hidden, because the mark already links home and four links plus the theme toggle do not fit beside it at 375px.

The long-running Dynamic Island bleed bug (page content rendering above the nav, into the safe-area zone) is fixed. The fix is NOT in `Nav.astro` — it's in `global.css`:

1. **`body { background-color: var(--color-bg) }`** — iOS Safari paints the safe-area zone above the layout viewport using **body's** background-color, not html's. Without this, Safari samples rasterised page content during scroll and the bleed appears.
2. **The grain texture lives on `body`'s `background-image` with `background-attachment: fixed`** — NOT as a `position: fixed; inset: 0` pseudo-element. Any fixed-position overlay covering the layout viewport defeats iOS's safe-area paint sampling, which is what made earlier attempts fail.

Don't reintroduce `html::after { position: fixed; inset: 0 }` for any reason. Don't add `viewport-fit=cover` unless you're prepared to handle every safe-area inset yourself; the default is correct here. `env(safe-area-inset-top)` returns 0 on iOS 18.x devices with a Dynamic Island, so don't depend on it. Refs: WebKit "Designing Websites for iPhone X"; zulip/zulip#37367 / #37515 (the Zulip team rediscovered the body-bg requirement). Verified clean on iOS 18.7 + iPhone 17 Pro simulator (iOS 26.4).

## Favicons

`public/`: `favicon.svg`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `favicon.ico`. All linked in `Base.astro`. The 16 to 32px icons are a split ink plate with a whole L (the SVG swaps to a light plate in dark mode); the touch icon is the full split LAP mark. Regenerate all of them and `social-card.jpg` with `node scripts/build-brand-assets.mjs`; the geometry lives in that script and is documented under "The mark" in `docs/design.md`.

## Test Suite

Run with `npx vitest run` (237 tests across 10 files). Tests require a completed `npm run build` first · build tests read from `dist/`.

### Unit tests (`tests/unit/`) · no build required

| File | What it covers |
|------|---------------|
| `config.test.ts` | `src/config/site.ts` · validates `site` metadata fields, `socials` list (≥5 entries, all `https://`; preserves Mastodon `rel: "me"`), hero and footer links (exactly 5: Threads, X, LinkedIn, GitHub, glass, with verified URLs and order) |
| `work.test.ts` | `src/data/work.ts` · validates `spotlight` entries (type/title/desc/meta/links), `experience` (required fields, descending start years, first entry is AWS), `talks` (type/title/event/year/links), `skillGroups` (exactly 4 groups with expected labels) |
| `content-photos.test.ts` | `src/content/photos/*.md` · validates every file has title, date, a `cdn.glass.photo` image URL and a unique `glassId`; checks optional location, orientation values, positive integer dimensions, aspect ratio 0.2-5.0, GPS bounds, `glassUrl`, and landscape/portrait dimension consistency |
| `sync-glass.test.ts` | `scripts/sync-glass.mjs` helpers · title/slug/EXIF parsing, override precedence, RSS and `__NEXT_DATA__` parsing, frontmatter round-trip |
| `content-posts.test.ts` | `src/content/posts/*.md` · validates every file has `type: post`, valid status enum, non-empty title/slug/author, kebab-case slug, optional tags array; for `published` posts checks publish_date validity, feature_image path matches `/post-images/<slug>/feature.(jpg\|jpeg\|png)`, slug consistency, and the NextDNS slug-correction sanity (`caching` not `cacheing`) |

### Build tests (`tests/build/`) · require `dist/` to exist

| File | What it covers |
|------|---------------|
| `routes.test.ts` | Top-level pages + `404.html`, all 17 photo detail routes, both collection routes; `/posts/` index + pagination (`/posts/2/`, `/posts/3/`); 25 published post detail dirs; every detail has a sibling `.md` companion; `/rss.xml` exists; post-detail hero renders from `/_astro/feature.*` with srcset + fetchpriority; homepage Writing feed thumbnails are pipeline-generated `/_astro/feature.*.webp` |
| `sitemap.test.ts` | `sitemap-index.xml` and `sitemap-0.xml` structure; total `<loc>` count is 49; contains `/posts/`, `/posts/2/`, `/posts/3/`, sample post slugs, all photos and collections; does NOT contain `/rss.xml`, `/llms.txt`, or `.md` companions |
| `meta.test.ts` | Page titles use `·` separator (no em-dash anywhere in any rendered `<title>`); OG/Twitter image fallback; canonical URLs; nav active state; footer has 6 links (5 socials + RSS, with RSS pointing to `/rss.xml`); hero and footer social labels, URLs, and order; RSS auto-discovery `<link rel="alternate">` on every page; Posts index titles for page 1 and page 2; post-detail og:image and twitter:image use the absolute feature image URL |
| `json-ld.test.ts` | `schema.org/Person` JSON-LD on homepage; `schema.org/Photograph` JSON-LD on photo detail pages; `schema.org/Article` JSON-LD on post detail pages (headline, url, datePublished, image, author/publisher); sanity test for posts without a feature image |
| `rss.test.ts` | `/rss.xml` is RSS 2.0; channel title contains "Mike Lapidakis" + "Writing" with no em-dash; ≥23 items; every link is `/posts/<slug>/`; every item has a feature-image `<enclosure>` with `image/jpeg` or `image/png` MIME; pubDates parse and are descending; drafts excluded; no `draft`/`published`/`empty-coffee` literal categories |

Photo and collection expectations in the build tests are derived from `src/content/photos` via `tests/helpers/photos.ts`, so re-syncing from Glass needs no test edits. **Adding/removing published posts** still needs manual updates: **adding/removing published posts** · the post detail dir count (currently 25) and pagination expectations need to track.

## Pending

- 301 redirects from empty.coffee to mike.lapidak.is/posts (with `cacheing → caching` remap for one URL)
- Vault → repo posts sync script (so future writing flows from Obsidian without manual export)
- Custom Giscus theme CSS (paper/ink palette parity inside the iframe) — currently using giscus's built-in `light` / `dark`. To wire a custom theme: host CSS at `/public/giscus-{light,dark}.css`, point `themeLight`/`themeDark` in `src/config/site.ts` at absolute URLs, and re-add `security.allowedDomains: [{ hostname: 'giscus.app', protocol: 'https' }]` in `astro.config.mjs` so Astro's dev `secFetchMiddleware` doesn't 403 the cross-origin stylesheet fetch.
- Polaroid talk thumbnails on /work (pre-approved in design.md, needs session/venue imagery)
