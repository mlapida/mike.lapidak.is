import { describe, it, expect } from 'vitest';
import {
  cleanTitle,
  buildSlug,
  parseAperture,
  parseShutter,
  parseIso,
  orientationOf,
  photoDate,
  fitWithin,
  buildPhoto,
  toMarkdown,
  parseFeed,
  parsePostPage,
} from '../../scripts/sync-glass.mjs';
import matter from 'gray-matter';

// Shape of the `post` object Glass embeds in __NEXT_DATA__ (trimmed).
const post = {
  friendly_id: 'GrdQ82d41zW3U6rMghVWc',
  description: '2/14/2026 - Valentine’s day in the city of love',
  created_at: '2026-11-24T02:25:35.052255Z',
  width: 6336,
  height: 9520,
  exif: {
    date_time_original: '2026-11-08T07:25:50Z',
    camera: 'Leica Q3',
    lens: 'Leica Summilux 28mm ƒ/1.7 ASPH',
    aperture: 'ƒ/1.7',
    focal_length: '28mm',
    iso: '200',
    exposure_time: '1/50s',
  },
  series: { title: 'Tokyo and Sydney 2026', is_hidden: false },
  share_url: 'https://glass.photo/lap/GrdQ82d41zW3U6rMghVWc',
  image3072x3072: 'https://cdn.glass.photo/sig/rs:fit:3072:3072:0/q:90/abc',
};

describe('sync-glass helpers', () => {
  it('cleanTitle strips date prefixes and normalises untitled', () => {
    expect(cleanTitle('2/14/2026 - Valentine’s day')).toBe('Valentine’s day');
    expect(cleanTitle('In the red')).toBe('In the red');
    expect(cleanTitle('Untitled photo')).toBe('Untitled');
    expect(cleanTitle('')).toBe('Untitled');
    expect(cleanTitle(undefined)).toBe('Untitled');
  });

  it('buildSlug is the lowercased Glass ID, independent of the title', () => {
    expect(buildSlug('GrdQ82d41zW3U6rMghVWc')).toBe('grdq82d41zw3u6rmghvwc');
    expect(() => buildSlug('../etc')).toThrow(/Unexpected Glass ID/);
  });

  it('parses Glass EXIF strings', () => {
    expect(parseAperture('ƒ/1.7')).toBe('1.7');
    expect(parseAperture('')).toBeUndefined();
    expect(parseShutter('1/50s')).toBe('1/50');
    expect(parseShutter('2s')).toBe('2s');
    expect(parseIso('200')).toBe(200);
    expect(parseIso(undefined)).toBeUndefined();
  });

  it('orientation and fit sizing', () => {
    expect(orientationOf(3000, 2000)).toBe('landscape');
    expect(orientationOf(2000, 3000)).toBe('portrait');
    expect(orientationOf(3000, 3010)).toBe('square');
    expect(fitWithin(6336, 9520, 3072)).toEqual({ width: 2045, height: 3072 });
    expect(fitWithin(1000, 800, 3072)).toEqual({ width: 1000, height: 800 });
  });

  it('photoDate prefers EXIF capture time, falls back to upload time', () => {
    expect(photoDate(post)).toBe('2026-11-08');
    expect(photoDate({ ...post, exif: {} })).toBe('2026-11-24');
  });
});

describe('buildPhoto', () => {
  it('maps Glass data to photo frontmatter', () => {
    const d = buildPhoto(post);
    expect(d).toMatchObject({
      title: 'Valentine’s day in the city of love',
      date: '2026-11-08',
      camera: 'Leica Q3',
      aperture: '1.7',
      shutter: '1/50',
      iso: 200,
      focalLength: '28mm',
      imgWidth: 2045,
      imgHeight: 3072,
      orientation: 'portrait',
      collection: 'Tokyo and Sydney 2026',
      glassId: 'GrdQ82d41zW3U6rMghVWc',
    });
    expect(d).not.toHaveProperty('location');
    expect(d).not.toHaveProperty('gps');
  });

  it('applies overrides: photo beats series beats Glass', () => {
    const d = buildPhoto(post, {
      series: { 'Tokyo and Sydney 2026': { location: 'Tokyo, Japan', featured: true } },
      photos: {
        GrdQ82d41zW3U6rMghVWc: { location: 'Shibuya, Tokyo', gps: { lat: 35.66, lng: 139.7 } },
      },
    });
    expect(d.location).toBe('Shibuya, Tokyo');
    expect(d.gps).toEqual({ lat: 35.66, lng: 139.7 });
    expect(d.featured).toBe(true);
  });

  it('hidden series do not become collections', () => {
    const d = buildPhoto({ ...post, series: { ...post.series, is_hidden: true } });
    expect(d).not.toHaveProperty('collection');
  });

  it('toMarkdown round-trips through gray-matter', () => {
    const d = buildPhoto(post, { photos: { [post.friendly_id]: { gps: { lat: 1.5, lng: -2 } } } });
    const parsed = matter(toMarkdown(d)).data;
    expect(parsed.title).toBe(d.title);
    expect(parsed.gps).toEqual({ lat: 1.5, lng: -2 });
    expect(parsed.iso).toBe(200);
    expect(parsed.image).toBe(post.image3072x3072);
  });
});

describe('Glass page parsing', () => {
  it('parseFeed extracts Glass IDs from RSS items', () => {
    const xml = `<?xml version="1.0"?><rss><channel><link>https://glass.photo/lap</link>
      <item><title>A</title><link>https://glass.photo/lap/AAA111</link></item>
      <item><title>B</title><link>https://glass.photo/lap/BBB222</link></item>
    </channel></rss>`;
    expect(parseFeed(xml)).toEqual([
      { glassId: 'AAA111', link: 'https://glass.photo/lap/AAA111' },
      { glassId: 'BBB222', link: 'https://glass.photo/lap/BBB222' },
    ]);
  });

  it('parsePostPage reads __NEXT_DATA__ and fails loudly without it', () => {
    const data = { props: { pageProps: { fallbackData: { post } } } };
    const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script></html>`;
    expect(parsePostPage(html).friendly_id).toBe(post.friendly_id);
    expect(() => parsePostPage('<html></html>')).toThrow(/__NEXT_DATA__/);
  });
});
