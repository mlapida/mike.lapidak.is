# mike.lapidak.is

Personal site for Mike Lapidakis, Security & Networking SA Leader at AWS. Built with Astro 7, deployed to Cloudflare Pages.

## Stack

- **Astro 7** · static output, no adapter; unified Markdown processor preserves the rehype image plugin
- **Tailwind CSS v4** via `@tailwindcss/vite`
- **@astrojs/sitemap** · auto-generated `sitemap-index.xml` + `sitemap-0.xml`
- **@astrojs/rss** · RSS 2.0 feed at `/rss.xml`
- **Cloudflare Pages** · hosting + CI/CD (auto-deploys on push to `main`)
- **Glass** · photo source; the public profile [glass.photo/lap](https://glass.photo/lap) syncs to the site

## Development

```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # production build → dist/
npm run preview      # preview built output locally
npx vitest run       # 237 tests across 10 files (build tests need a dist/ first)
```

The build disables Astro telemetry so it does not require a writable home
directory, and enables Node's environment proxy support for remote photo
downloads. In Codex cloud, use Node 24.0.0+ or 22.21.0+ so `fetch` honors
`HTTP_PROXY` / `HTTPS_PROXY` / `NO_PROXY`. For a clean install when the home
directory is read-only, run `npm ci --cache /workspace/.npm-cache`.

## Pull request reviews and CI

Native Codex reviews follow [AGENTS.md](AGENTS.md), migrated from the previous
Claude guidance. [Review setup and activation](docs/code-review.md) documents
the owner settings needed for automatic reviews and `@codex` PR assistance.
Repository changes alone do not activate the native reviewer.

The **Build and test** GitHub Actions check runs `npm ci` and
`npm run test:ci` on Node 24. Cloudflare Pages continues to supply its
existing build and preview check.

## Routes

| Route | Source | Notes |
|---|---|---|
| `/` | `src/pages/index.astro` | Hero, latest 5 posts with thumbnails, section cards |
| `/work/` | `src/pages/work.astro` | Career, spotlight publications, talks, skills |
| `/photography/` | `src/pages/photography.astro` | Justified-row grid + collection stacks |
| `/photography/<slug>/` | `src/pages/photography/[slug].astro` | EXIF, Leaflet GPS map, prev/next |
| `/photography/collection/<slug>/` | `src/pages/photography/collection/[slug].astro` | Per-collection grid |
| `/posts/`, `/posts/2/`, `/posts/3/` | `src/pages/posts/[...page].astro` | Writing index, paginated 10/page, year-grouped |
| `/posts/<slug>/` | `src/pages/posts/[slug].astro` | Post detail with hero image, prev/next, Article JSON-LD |
| `/posts/<slug>.md` | `src/pages/posts/[slug].md.ts` | Raw markdown source per post (noindexed) |
| `/rss.xml` | `src/pages/rss.xml.ts` | RSS 2.0 feed of all published posts with feature-image enclosures |
| `/llms.txt` | `src/pages/llms.txt.ts` | llmstxt.org-format site summary, generated from posts + work data (noindexed) |

## Photo Sync

Photos are published on [Glass](https://glass.photo/lap) and synced into `src/content/photos/*.md`. No credentials are needed. A GitHub Action (`.github/workflows/sync-photos.yml`) runs the sync daily and pushes any changes to `main` after the build and tests pass; run it manually from the Actions tab, or locally:

```bash
npm run sync:dry             # dry run · no writes
npm run sync                 # write/update/remove photo files (no git commit)
npm run sync:build           # sync + build
```

- Glass **series** become collections; other photos are singles.
- Images are served from Glass's CDN at 3072px and optimised by Astro at build time.
- Glass doesn't expose location or GPS. Add them per series or per photo in `src/data/photo-overrides.json`, then re-run the sync. See `AGENTS.md` for the format.

## Post Image Migration

Body images for imported posts are managed by an idempotent script (safe to re-run):

```bash
node scripts/migrate-post-images.mjs              # download from media.empty.coffee → public/post-images/<slug>/
node scripts/migrate-post-images.mjs --dry-run
```

Feature/hero images live at `public/post-images/<slug>/feature.<ext>` and are referenced from each post's `feature_image` frontmatter field.

## Editable Content

These files contain site content and can be updated independently of the templates:

| File | What to edit |
|------|-------------|
| `src/config/site.ts` | Name, bio, role, URL, and all social links (`socials`, `heroSocials`, `footerSocials`) |
| `src/data/work.ts` | Work experience, spotlight publications, talks, skill groups |
| `src/content/posts/*.md` | Post markdown + frontmatter (type, status, title, description, publish_date, slug, source_url, author, word_count, feature_image, tags) |
| `src/content/photos/*.md` | Photo metadata · generated from Glass by the sync script (manual edits are overwritten on the next sync) |
| `src/data/photo-overrides.json` | Location, GPS, title or featured overrides for synced photos, by series or Glass ID |
| `public/profile.jpg` | Profile photo |
| `public/social-card.jpg` | Default OG/Twitter share image |
| `public/post-images/<slug>/*` | Local copies of every image referenced by a post (body + `feature.<ext>`) |

Template and layout files live in `src/layouts/`, `src/components/`, and `src/pages/`.

## Project Structure

```
src/
  config/site.ts                       # site metadata, social links
  content.config.ts                    # photo + post collection schemas
  content/
    photos/*.md                        # photo frontmatter (auto-generated by sync)
    posts/*.md                         # post content + frontmatter
  data/work.ts                         # work history, spotlight, talks, skills
  layouts/Base.astro                   # base HTML, OG/Twitter meta, RSS auto-discovery, fonts
  components/
    Nav.astro                          # sticky nav
    Footer.astro                       # social links + RSS link + copyright
  pages/
    index.astro                        # homepage + Writing feed
    photography.astro                  # photo grid + collection cards
    photography/[slug].astro           # photo detail: EXIF, Leaflet map, prev/next
    photography/collection/[slug].astro # per-collection grid
    work.astro                         # professional background
    posts/
      [...page].astro                  # /posts/, /posts/2/, /posts/3/ · paginated index
      [slug].astro                     # post detail with hero image
      [slug].md.ts                     # raw markdown source endpoint
    rss.xml.ts                         # RSS 2.0 feed
    llms.txt.ts                        # llmstxt.org site summary
  styles/global.css                    # CSS custom properties
scripts/
  sync-glass.mjs                       # Glass profile → .md sync
  migrate-post-images.mjs              # body images for posts
public/
  favicon-16x16.png
  favicon-32x32.png
  favicon.ico
  apple-touch-icon.png
  social-card.jpg
  profile.jpg
  robots.txt
  _headers                             # Cloudflare Pages headers (X-Robots-Tag noindex on /posts/*.md and /llms.txt)
  post-images/<slug>/                  # local copies of post body and feature images
tests/
  unit/                                # config, work, content-photos, content-posts
  build/                               # routes, sitemap, meta, json-ld, rss
  helpers/                             # dist + cheerio HTML loader
```

## Deployment

Cloudflare Pages · auto-deploys on push to `main`. Every pushed branch also gets a preview at `<branch>.mike-lapidak-is.pages.dev`.

- Build command: `npm run build`
- Output directory: `dist`
- Node version: 22.12.0 or newer
