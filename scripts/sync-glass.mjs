#!/usr/bin/env node
/**
 * sync-glass.mjs
 *
 * Syncs photos from a Glass profile (https://glass.photo/<user>) into
 * src/content/photos/*.md (the Astro `photos` content collection).
 *
 *   1. Reads the profile's public RSS feed for the list of photos.
 *   2. Fetches each photo's page and reads its embedded Next.js data for
 *      EXIF, original dimensions and series (series → `collection`).
 *   3. Applies hand-written overrides from src/data/photo-overrides.json
 *      (Glass exposes no location/GPS, so those come only from overrides).
 *   4. Writes one .md per photo and removes .md files for photos that are
 *      no longer on the profile.
 *
 * Images are not copied anywhere: frontmatter points at Glass's CDN and
 * Astro fetches + optimises them at build time.
 *
 * Usage:
 *   node scripts/sync-glass.mjs [--dry-run] [--user <name>] [--allow-mass-delete]
 *
 * No credentials are needed; everything read here is public.
 */

import { readFileSync, writeFileSync, unlinkSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';

// ─── CLI / config ────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const ALLOW_MASS_DELETE = args.includes('--allow-mass-delete');
const userIdx = args.indexOf('--user');
const GLASS_USER = (userIdx !== -1 ? args[userIdx + 1] : process.env.GLASS_USER) || 'lap';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PHOTOS_DIR = join(REPO, 'src/content/photos');
const OVERRIDES_PATH = join(REPO, 'src/data/photo-overrides.json');

const FEED_URL = `https://glass.photo/${GLASS_USER}/rss`;
const CONCURRENCY = 4;
const FETCH_TIMEOUT_MS = 20_000;
// Refuse to delete more than this share of existing photos in one run unless
// --allow-mass-delete is passed. Guards against a truncated or broken feed.
const MAX_DELETE_RATIO = 0.5;

// ─── Helpers (exported for unit tests) ───────────────────────────────────────

/**
 * Display title from a Glass caption. Glass captions are free text: strip a
 * leading "M/D/YYYY - " date prefix, and treat empty / "Untitled photo" as
 * untitled.
 */
export function cleanTitle(caption) {
  const t = String(caption ?? '')
    .trim()
    .replace(/^\d{1,2}\/\d{1,2}\/\d{2,4}\s*[-–—:]\s*/, '')
    .trim();
  if (!t || /^untitled( photo)?$/i.test(t)) return 'Untitled';
  return t;
}

/**
 * URL slug: the Glass ID, lowercased. It never changes when a caption is
 * edited. Lowercase because Astro's glob loader lowercases content IDs anyway,
 * and lowercase URLs are friendlier to type and share.
 */
export function buildSlug(glassId) {
  if (!/^[A-Za-z0-9]+$/.test(glassId)) throw new Error(`Unexpected Glass ID: ${glassId}`);
  return glassId.toLowerCase();
}

/** "ƒ/1.7" → "1.7" (the page renders the "f/" prefix itself). */
export function parseAperture(v) {
  const m = String(v ?? '').match(/(\d+(?:\.\d+)?)/);
  return m ? m[1] : undefined;
}

/** "1/50s" → "1/50", "2s" → "2s" (whole seconds keep their unit). */
export function parseShutter(v) {
  const s = String(v ?? '').trim();
  if (!s) return undefined;
  return s.includes('/') ? s.replace(/s$/, '') : s;
}

export function parseIso(v) {
  const n = parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function orientationOf(w, h) {
  const r = w / h;
  if (r > 1.02) return 'landscape';
  if (r < 0.98) return 'portrait';
  return 'square';
}

/** YYYY-MM-DD from EXIF capture time, falling back to the upload time. */
export function photoDate(post) {
  const raw = post.exif?.date_time_original || post.created_at;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new Error(`Unparseable date for ${post.friendly_id}: ${raw}`);
  return d.toISOString().slice(0, 10);
}

/** Size of an image fit inside a box×box square, as Glass's CDN does. */
export function fitWithin(w, h, box) {
  const scale = Math.min(1, box / Math.max(w, h));
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

/**
 * Merge Glass data with overrides into the frontmatter object.
 * Override precedence: per-photo > per-series > Glass.
 */
export function buildPhoto(post, overrides = {}) {
  const glassId = post.friendly_id;
  const series = post.series && !post.series.is_hidden ? post.series.title : undefined;
  const seriesOv = (series && overrides.series?.[series]) || {};
  const photoOv = overrides.photos?.[glassId] || {};
  const ov = { ...seriesOv, ...photoOv };

  const image = post.image3072x3072;
  if (!image) throw new Error(`No image URL for ${glassId}`);
  const { width, height } = fitWithin(post.width, post.height, 3072);

  const exif = post.exif ?? {};
  const camera = exif.camera || [post.camera?.maker, post.camera?.model].filter(Boolean).join(' ') || undefined;
  const lens = exif.lens || [post.lens?.maker, post.lens?.model].filter(Boolean).join(' ') || undefined;

  const data = {
    title: ov.title ?? cleanTitle(post.description),
    date: photoDate(post),
    location: ov.location,
    gps: ov.gps,
    camera,
    lens,
    aperture: parseAperture(exif.aperture),
    shutter: parseShutter(exif.exposure_time),
    iso: parseIso(exif.iso),
    focalLength: exif.focal_length || undefined,
    image,
    imgWidth: width,
    imgHeight: height,
    featured: ov.featured ?? false,
    orientation: orientationOf(width, height),
    collection: ov.collection ?? series,
    glassId,
    glassUrl: post.share_url || `https://glass.photo/${GLASS_USER}/${glassId}`,
  };
  for (const k of Object.keys(data)) if (data[k] === undefined || data[k] === '') delete data[k];
  return data;
}

/** Serialise frontmatter deterministically (stable diffs between runs). */
export function toMarkdown(data) {
  const lines = ['---'];
  for (const [k, v] of Object.entries(data)) {
    if (k === 'date') lines.push(`date: ${v}`);
    else if (k === 'gps') {
      lines.push('gps:', `  lat: ${v.lat}`, `  lng: ${v.lng}`);
    } else if (typeof v === 'string') lines.push(`${k}: ${JSON.stringify(v)}`);
    else lines.push(`${k}: ${v}`);
  }
  lines.push('---', '');
  return lines.join('\n');
}

// ─── Glass access ────────────────────────────────────────────────────────────

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'photo-sync (+https://mike.lapidak.is)' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`GET ${url} → HTTP ${res.status}`);
  return res.text();
}

/** [{ glassId, link }] from the profile RSS feed, newest first. */
export function parseFeed(xml) {
  const $ = cheerio.load(xml, { xml: true });
  return $('item')
    .map((_, el) => {
      const link = $(el).children('link').text().trim();
      const glassId = link.split('/').pop();
      return { glassId, link };
    })
    .get()
    .filter(i => i.glassId);
}

/** The `post` object embedded in a Glass photo page's __NEXT_DATA__. */
export function parsePostPage(html) {
  const $ = cheerio.load(html);
  const raw = $('script#__NEXT_DATA__').text();
  if (!raw) throw new Error('No __NEXT_DATA__ on page (Glass layout changed?)');
  const post = JSON.parse(raw)?.props?.pageProps?.fallbackData?.post;
  if (!post?.friendly_id) throw new Error('No post data in __NEXT_DATA__ (Glass layout changed?)');
  return post;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

/** Map<glassId, slug> for photo files already on disk. */
function loadExisting() {
  const map = new Map();
  if (!existsSync(PHOTOS_DIR)) return map;
  for (const file of readdirSync(PHOTOS_DIR).filter(f => f.endsWith('.md'))) {
    const text = readFileSync(join(PHOTOS_DIR, file), 'utf-8');
    const m = text.match(/^glassId:\s*"?([A-Za-z0-9]+)"?\s*$/m);
    map.set(m ? m[1] : `__unmanaged__/${file}`, file.replace(/\.md$/, ''));
  }
  return map;
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`Glass sync · user "${GLASS_USER}"${DRY_RUN ? ' · DRY RUN' : ''}`);

  const overrides = existsSync(OVERRIDES_PATH)
    ? JSON.parse(readFileSync(OVERRIDES_PATH, 'utf-8'))
    : {};

  const items = parseFeed(await fetchText(FEED_URL));
  if (items.length === 0) throw new Error(`Feed ${FEED_URL} has no items; refusing to sync.`);
  console.log(`Feed: ${items.length} photos`);

  const posts = await mapLimit(items, CONCURRENCY, async ({ link, glassId }) => {
    try {
      return parsePostPage(await fetchText(link));
    } catch (err) {
      throw new Error(`${glassId}: ${err.message}`);
    }
  });

  const existing = loadExisting();
  const seen = new Set();
  const usedSlugs = new Map();
  let written = 0;
  let unchanged = 0;

  for (const post of posts) {
    const data = buildPhoto(post, overrides);
    seen.add(data.glassId);

    const slug = buildSlug(data.glassId);
    if (usedSlugs.has(slug)) {
      throw new Error(`Glass IDs ${usedSlugs.get(slug)} and ${data.glassId} collide when lowercased`);
    }
    usedSlugs.set(slug, data.glassId);
    const previous = existing.get(data.glassId);
    if (previous && previous !== slug && !DRY_RUN) {
      // File from an older naming scheme: move it to the ID-based name.
      unlinkSync(join(PHOTOS_DIR, `${previous}.md`));
    }

    const path = join(PHOTOS_DIR, `${slug}.md`);
    const md = toMarkdown(data);
    if (existsSync(path) && readFileSync(path, 'utf-8') === md) {
      unchanged++;
      continue;
    }
    console.log(`  ${existing.has(data.glassId) ? 'update' : 'add   '} ${slug}`);
    if (!DRY_RUN) writeFileSync(path, md);
    written++;
  }

  const stale = [...existing].filter(([id]) => !seen.has(id));
  if (existing.size > 0 && stale.length / existing.size > MAX_DELETE_RATIO && !ALLOW_MASS_DELETE) {
    const managed = stale.filter(([id]) => !id.startsWith('__unmanaged__/')).length;
    // A first migration (all files unmanaged) is expected to replace everything.
    if (managed > 0) {
      throw new Error(
        `Would remove ${stale.length} of ${existing.size} photos. If that is intended ` +
          `(e.g. photos deleted on Glass), re-run with --allow-mass-delete.`,
      );
    }
  }
  for (const [id, slug] of stale) {
    console.log(`  remove ${slug}${id.startsWith('__unmanaged__/') ? ' (not from Glass)' : ''}`);
    if (!DRY_RUN) unlinkSync(join(PHOTOS_DIR, `${slug}.md`));
  }

  const unusedSeries = Object.keys(overrides.series ?? {}).filter(
    s => !posts.some(p => p.series?.title === s),
  );
  const unusedPhotos = Object.keys(overrides.photos ?? {}).filter(id => !seen.has(id));
  for (const s of unusedSeries) console.warn(`  warning: override for unknown series "${s}"`);
  for (const id of unusedPhotos) console.warn(`  warning: override for unknown photo "${id}"`);

  console.log(`\nDone: ${written} written, ${unchanged} unchanged, ${stale.length} removed.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(err => {
    console.error(`\nSync failed: ${err.message}`);
    process.exit(1);
  });
}
