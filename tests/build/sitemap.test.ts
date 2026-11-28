import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { requireDist, distPath } from '../helpers/dist.js';
import { PHOTO_SLUGS, COLLECTION_SLUGS } from '../helpers/photos.js';


const POST_SLUGS_SAMPLE = [
  'review-weatherflow-tempest-weather-station',
  'unifi-ppsk-guide-consolidate-multiple-ssids-with-private-pre-shared-keys',
  'nextdns-caching-unifi-dream-machine',
  'photo-backup-bakeoff-photoprism-vs-immich-review',
  'simple-joys-static-sites',
];

let sitemapIndex = '';
let sitemap0 = '';

beforeAll(() => {
  requireDist();
  sitemapIndex = readFileSync(distPath('sitemap-index.xml'), 'utf-8');
  sitemap0 = readFileSync(distPath('sitemap-0.xml'), 'utf-8');
});

describe('sitemap-index.xml', () => {
  it('starts with <?xml', () => {
    expect(sitemapIndex.trimStart()).toMatch(/^<\?xml/);
  });

  it('contains <sitemapindex', () => {
    expect(sitemapIndex).toContain('<sitemapindex');
  });

  it('references sitemap-0.xml', () => {
    expect(sitemapIndex).toContain('https://mike.lapidak.is/sitemap-0.xml');
  });
});

describe('sitemap-0.xml', () => {
  it('contains <urlset', () => {
    expect(sitemap0).toContain('<urlset');
  });

  it('contains homepage loc', () => {
    expect(sitemap0).toContain('<loc>https://mike.lapidak.is/</loc>');
  });

  it('contains photography loc', () => {
    expect(sitemap0).toContain('<loc>https://mike.lapidak.is/photography/</loc>');
  });

  it('contains work loc', () => {
    expect(sitemap0).toContain('<loc>https://mike.lapidak.is/work/</loc>');
  });

  it.each(PHOTO_SLUGS)('contains loc for photo %s', (slug) => {
    expect(sitemap0).toContain(
      `<loc>https://mike.lapidak.is/photography/${slug}/</loc>`
    );
  });

  it.each(COLLECTION_SLUGS)('contains loc for collection %s', (slug) => {
    expect(sitemap0).toContain(
      `<loc>https://mike.lapidak.is/photography/collection/${slug}/</loc>`
    );
  });

  it('contains posts index loc', () => {
    expect(sitemap0).toContain('<loc>https://mike.lapidak.is/posts/</loc>');
  });

  it('contains posts pagination locs (/posts/2/, /posts/3/)', () => {
    expect(sitemap0).toContain('<loc>https://mike.lapidak.is/posts/2/</loc>');
    expect(sitemap0).toContain('<loc>https://mike.lapidak.is/posts/3/</loc>');
  });

  it.each(POST_SLUGS_SAMPLE)('contains loc for post %s', (slug) => {
    expect(sitemap0).toContain(
      `<loc>https://mike.lapidak.is/posts/${slug}/</loc>`
    );
  });

  it('does NOT contain rss.xml, llms.txt, or .md companion routes', () => {
    expect(sitemap0).not.toContain('/rss.xml');
    expect(sitemap0).not.toContain('/llms.txt');
    expect(sitemap0).not.toMatch(/<loc>[^<]+\.md<\/loc>/);
  });

  it('total <loc> count matches pages, photos, collections and posts', () => {
    // 4 top-level (/, /photography/, /posts/, /work/)
    // + one per photo + one per collection (both from synced Glass content)
    // + 24 post details + 2 pagination pages (/posts/2/, /posts/3/)
    const matches = sitemap0.match(/<loc>/g);
    expect(matches?.length).toBe(4 + PHOTO_SLUGS.length + COLLECTION_SLUGS.length + 24 + 2);
  });

  it('all <loc> entries start with https://mike.lapidak.is', () => {
    const locs = [...sitemap0.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
    for (const loc of locs) {
      expect(loc).toMatch(/^https:\/\/mike\.lapidak\.is/);
    }
  });

  it('no duplicate <loc> entries', () => {
    const locs = [...sitemap0.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
    expect(new Set(locs).size).toBe(locs.length);
  });
});
