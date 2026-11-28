import { describe, it, expect, beforeAll } from 'vitest';
import { requireDist } from '../helpers/dist.js';
import { loadHtml } from '../helpers/parse-html.js';
import { SAMPLE_PHOTO } from '../helpers/photos.js';

beforeAll(() => {
  requireDist();
});

describe('Homepage meta tags', () => {
  it('<title> is "Mike Lapidakis"', () => {
    const $ = loadHtml('index.html');
    expect($('title').text()).toBe('Mike Lapidakis');
  });

  it('og:title is "Mike Lapidakis"', () => {
    const $ = loadHtml('index.html');
    expect($('meta[property="og:title"]').attr('content')).toBe('Mike Lapidakis');
  });

  it('og:description is non-empty (length > 20)', () => {
    const $ = loadHtml('index.html');
    const desc = $('meta[property="og:description"]').attr('content') ?? '';
    expect(desc.length).toBeGreaterThan(20);
  });

  it('og:image starts with https://', () => {
    const $ = loadHtml('index.html');
    expect($('meta[property="og:image"]').attr('content')).toMatch(/^https:\/\//);
  });

  it('canonical href is https://mike.lapidak.is/', () => {
    const $ = loadHtml('index.html');
    expect($('link[rel="canonical"]').attr('href')).toBe('https://mike.lapidak.is/');
  });

  it('sitemap link href is /sitemap-index.xml', () => {
    const $ = loadHtml('index.html');
    expect($('link[rel="sitemap"]').attr('href')).toBe('/sitemap-index.xml');
  });

  it('meta author is Mike Lapidakis', () => {
    const $ = loadHtml('index.html');
    expect($('meta[name="author"]').attr('content')).toBe('Mike Lapidakis');
  });

  it('twitter:card is summary_large_image', () => {
    const $ = loadHtml('index.html');
    expect($('meta[name="twitter:card"]').attr('content')).toBe('summary_large_image');
  });
});

describe('Work page meta tags', () => {
  it('<title> is "Work · Mike Lapidakis"', () => {
    const $ = loadHtml('work/index.html');
    expect($('title').text()).toBe('Work · Mike Lapidakis');
  });

  it('canonical href is https://mike.lapidak.is/work/', () => {
    const $ = loadHtml('work/index.html');
    expect($('link[rel="canonical"]').attr('href')).toBe('https://mike.lapidak.is/work/');
  });

  it('og:image falls back to /social-card.jpg', () => {
    const $ = loadHtml('work/index.html');
    expect($('meta[property="og:image"]').attr('content')).toBe(
      'https://mike.lapidak.is/social-card.jpg'
    );
  });
});

describe('Photo detail meta tags (sample synced photo)', () => {
  const page = `photography/${SAMPLE_PHOTO.slug}/index.html`;
  const { title, date, camera, location } = SAMPLE_PHOTO.data;

  it('<title> is "<photo title> · Mike Lapidakis"', () => {
    const $ = loadHtml(page);
    expect($('title').text()).toBe(`${title} · Mike Lapidakis`);
  });

  it('og:description contains year, camera and (when set) location', () => {
    const $ = loadHtml(page);
    const desc = $('meta[property="og:description"]').attr('content') ?? '';
    expect(desc).toContain(String(new Date(date).getUTCFullYear()));
    expect(desc).toContain(camera);
    if (location) expect(desc).toContain(location);
    expect(desc).not.toContain('undefined');
  });

  it('og:image is the Glass CDN URL', () => {
    const $ = loadHtml(page);
    const img = $('meta[property="og:image"]').attr('content') ?? '';
    expect(img).toMatch(/^https:\/\/cdn\.glass\.photo\//);
  });

  it('canonical href is the photo page URL', () => {
    const $ = loadHtml(page);
    expect($('link[rel="canonical"]').attr('href')).toBe(
      `https://mike.lapidak.is/photography/${SAMPLE_PHOTO.slug}/`
    );
  });

  it('links back to the photo on Glass', () => {
    const $ = loadHtml(page);
    expect($('.glass-link a').attr('href')).toBe(SAMPLE_PHOTO.data.glassUrl);
  });
});

describe('RSS auto-discovery', () => {
  it('homepage <head> includes <link rel="alternate" type="application/rss+xml" href="/rss.xml">', () => {
    const $ = loadHtml('index.html');
    const link = $('link[rel="alternate"][type="application/rss+xml"]');
    expect(link.length).toBe(1);
    expect(link.attr('href')).toBe('/rss.xml');
  });

  it('post detail <head> includes the same RSS alternate link', () => {
    const $ = loadHtml('posts/review-weatherflow-tempest-weather-station/index.html');
    const link = $('link[rel="alternate"][type="application/rss+xml"]');
    expect(link.length).toBe(1);
    expect(link.attr('href')).toBe('/rss.xml');
  });
});

describe('Posts index meta tags', () => {
  it('<title> is "Writing · Mike Lapidakis" on page 1', () => {
    const $ = loadHtml('posts/index.html');
    expect($('title').text()).toBe('Writing · Mike Lapidakis');
  });

  it('<title> is "Writing · page 2 · Mike Lapidakis" on page 2', () => {
    const $ = loadHtml('posts/2/index.html');
    expect($('title').text()).toBe('Writing · page 2 · Mike Lapidakis');
  });

  it('canonical href on page 1 is /posts/', () => {
    const $ = loadHtml('posts/index.html');
    expect($('link[rel="canonical"]').attr('href')).toBe('https://mike.lapidak.is/posts/');
  });

  it('the RSS callout link in the page header points to /rss.xml', () => {
    const $ = loadHtml('posts/index.html');
    expect($('.page-rss').attr('href')).toBe('/rss.xml');
  });
});

describe('Post detail meta tags (review-weatherflow-tempest-weather-station)', () => {
  const path = 'posts/review-weatherflow-tempest-weather-station/index.html';

  it('<title> uses · separator (no em-dash)', () => {
    const $ = loadHtml(path);
    expect($('title').text()).toBe('A Month with the Tempest Weather Station · Mike Lapidakis');
  });

  it('og:image is an absolute pipeline-generated JPEG of the feature image', () => {
    const $ = loadHtml(path);
    expect($('meta[property="og:image"]').attr('content')).toMatch(
      /^https:\/\/mike\.lapidak\.is\/_astro\/feature\.[^/]+\.jpe?g$/,
    );
  });

  it('twitter:image matches og:image', () => {
    const $ = loadHtml(path);
    const og = $('meta[property="og:image"]').attr('content');
    const tw = $('meta[name="twitter:image"]').attr('content');
    expect(tw).toBe(og);
  });
});

describe('No em-dash in any rendered page <title>', () => {
  const pages = [
    'index.html',
    'work/index.html',
    'photography/index.html',
    'posts/index.html',
    'posts/2/index.html',
    'posts/review-weatherflow-tempest-weather-station/index.html',
    `photography/${SAMPLE_PHOTO.slug}/index.html`,
  ];

  it.each(pages)('%s title uses no em-dash or en-dash', (page) => {
    const $ = loadHtml(page);
    expect($('title').text()).not.toMatch(/[—–]/);
  });
});

describe('Nav active state', () => {
  it('homepage: exactly 1 active link, href is /', () => {
    const $ = loadHtml('index.html');
    const active = $('.nav__link--active');
    expect(active.length).toBe(1);
    expect(active.attr('href')).toBe('/');
  });

  it('work page: exactly 1 active link, href is /work', () => {
    const $ = loadHtml('work/index.html');
    const active = $('.nav__link--active');
    expect(active.length).toBe(1);
    expect(active.attr('href')).toBe('/work');
  });

  it('photo detail: exactly 1 active link, href is /photography', () => {
    const $ = loadHtml(`photography/${SAMPLE_PHOTO.slug}/index.html`);
    const active = $('.nav__link--active');
    expect(active.length).toBe(1);
    expect(active.attr('href')).toBe('/photography');
  });
});

describe('Footer (homepage)', () => {
  it('.footer__copy contains 2026 and Mike Lapidakis', () => {
    const $ = loadHtml('index.html');
    const copy = $('.footer__copy').text();
    expect(copy).toContain('2026');
    expect(copy).toContain('Mike Lapidakis');
  });

  it('.footer__link count is 6 (5 socials + RSS)', () => {
    const $ = loadHtml('index.html');
    expect($('.footer__link').length).toBe(6);
  });

  it('footer contains an RSS link to /rss.xml', () => {
    const $ = loadHtml('index.html');
    const rss = $('.footer__link').filter((_, el) => $(el).attr('href') === '/rss.xml');
    expect(rss.length).toBe(1);
  });

  it('hero and footer use the requested social labels, URLs, and order', () => {
    const $ = loadHtml('index.html');
    const expected = [
      ['Threads', 'https://www.threads.net/@mikelapidakis'],
      ['X', 'https://x.com/MikeLapidakis'],
      ['LinkedIn', 'https://linkedin.com/in/mikelapidakis'],
      ['GitHub', 'https://github.com/mlapida'],
      ['glass', 'https://glass.photo/lap'],
    ];
    for (const selector of ['.hero__link', '.footer__link[target="_blank"]']) {
      const links = $(selector).toArray().map(el => [$(el).text().trim(), $(el).attr('href')]);
      expect(links).toEqual(expected);
    }
  });
});
