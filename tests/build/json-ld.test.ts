import { describe, it, expect, beforeAll } from 'vitest';
import { requireDist } from '../helpers/dist.js';
import { extractJsonLd } from '../helpers/parse-html.js';
import { PHOTO_SLUGS, SAMPLE_PHOTO } from '../helpers/photos.js';

beforeAll(() => {
  requireDist();
});

describe('Homepage Person JSON-LD', () => {
  it('has @context, @type, name, url, sameAs, jobTitle', () => {
    const blocks = extractJsonLd('index.html');
    const person = blocks.find((b: any) => b['@type'] === 'Person') as any;
    expect(person).toBeDefined();
    expect(person['@context']).toBe('https://schema.org');
    expect(person['@type']).toBe('Person');
    expect(person.name).toBe('Mike Lapidakis');
    expect(person.url).toBe('https://mike.lapidak.is');
  });

  it('sameAs is array with >= 1 https:// URL and includes linkedin.com and github.com', () => {
    const blocks = extractJsonLd('index.html');
    const person = blocks.find((b: any) => b['@type'] === 'Person') as any;
    expect(Array.isArray(person.sameAs)).toBe(true);
    expect(person.sameAs.length).toBeGreaterThanOrEqual(1);
    for (const url of person.sameAs) {
      expect(url).toMatch(/^https:\/\//);
    }
    expect(person.sameAs.some((u: string) => u.includes('linkedin.com'))).toBe(true);
    expect(person.sameAs.some((u: string) => u.includes('github.com'))).toBe(true);
  });

  it('jobTitle is non-empty string', () => {
    const blocks = extractJsonLd('index.html');
    const person = blocks.find((b: any) => b['@type'] === 'Person') as any;
    expect(typeof person.jobTitle).toBe('string');
    expect(person.jobTitle.length).toBeGreaterThan(0);
  });
});

describe('Photo detail JSON-LD (sample synced photo)', () => {
  const page = `photography/${SAMPLE_PHOTO.slug}/index.html`;
  const data = SAMPLE_PHOTO.data;
  const photo = () =>
    extractJsonLd(page).find((b: any) => b['@type'] === 'Photograph') as any;

  it('@type is Photograph', () => {
    expect(photo()).toBeDefined();
  });

  it('name is the photo title', () => {
    expect(photo().name).toBe(data.title);
  });

  it('contentUrl is the Glass CDN image', () => {
    expect(photo().contentUrl).toBe(data.image);
  });

  it('url is the photo page URL (no trailing slash)', () => {
    expect(photo().url).toBe(`https://mike.lapidak.is/photography/${SAMPLE_PHOTO.slug}`);
  });

  it('dateCreated matches YYYY-MM-DD format', () => {
    expect(photo().dateCreated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('locationCreated reflects location/gps overrides, and is omitted without them', () => {
    const loc = photo().locationCreated;
    if (!data.location && !data.gps) {
      expect(loc).toBeUndefined();
      return;
    }
    expect(loc['@type']).toBe('Place');
    if (data.location) expect(loc.name).toBe(data.location);
    if (data.gps) {
      expect(loc.geo['@type']).toBe('GeoCoordinates');
      expect(loc.geo.latitude).toBeCloseTo(data.gps.lat, 4);
      expect(loc.geo.longitude).toBeCloseTo(data.gps.lng, 4);
    }
  });

  it('sameAs is the Glass permalink', () => {
    expect(photo().sameAs).toBe(data.glassUrl);
  });

  it('creator is Person with name Mike Lapidakis and site url', () => {
    expect(photo().creator['@type']).toBe('Person');
    expect(photo().creator.name).toBe('Mike Lapidakis');
    expect(photo().creator.url).toBe('https://mike.lapidak.is');
  });
});

describe('Photo pages each have exactly 1 Photograph JSON-LD block', () => {
  it.each(PHOTO_SLUGS)('photography/%s has 1 Photograph block', (slug) => {
    const blocks = extractJsonLd(`photography/${slug}/index.html`);
    const photoBlocks = blocks.filter((b: any) => b['@type'] === 'Photograph');
    expect(photoBlocks.length).toBe(1);
  });
});

describe('Post detail Article JSON-LD (review-weatherflow-tempest-weather-station)', () => {
  const path = 'posts/review-weatherflow-tempest-weather-station/index.html';

  it('@type is Article', () => {
    const blocks = extractJsonLd(path);
    const article = blocks.find((b: any) => b['@type'] === 'Article') as any;
    expect(article).toBeDefined();
  });

  it('headline matches the post title', () => {
    const blocks = extractJsonLd(path);
    const article = blocks.find((b: any) => b['@type'] === 'Article') as any;
    expect(article.headline).toBe('A Month with the Tempest Weather Station');
  });

  it('url is the absolute post URL with trailing slash', () => {
    const blocks = extractJsonLd(path);
    const article = blocks.find((b: any) => b['@type'] === 'Article') as any;
    expect(article.url).toBe(
      'https://mike.lapidak.is/posts/review-weatherflow-tempest-weather-station/',
    );
  });

  it('datePublished matches YYYY-MM-DD', () => {
    const blocks = extractJsonLd(path);
    const article = blocks.find((b: any) => b['@type'] === 'Article') as any;
    expect(article.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('image is an absolute pipeline-generated feature image URL', () => {
    const blocks = extractJsonLd(path);
    const article = blocks.find((b: any) => b['@type'] === 'Article') as any;
    expect(article.image).toMatch(
      /^https:\/\/mike\.lapidak\.is\/_astro\/feature\.[^/]+\.jpe?g$/,
    );
  });

  it('author and publisher are Person Mike Lapidakis', () => {
    const blocks = extractJsonLd(path);
    const article = blocks.find((b: any) => b['@type'] === 'Article') as any;
    expect(article.author['@type']).toBe('Person');
    expect(article.author.name).toBe('Mike Lapidakis');
    expect(article.publisher.name).toBe('Mike Lapidakis');
  });
});

describe('Posts without feature_image still produce valid Article JSON-LD', () => {
  // Sanity: the schema permits a missing feature image. Spot-check the
  // first published post and verify Article validates either way.
  const path = 'posts/an-ode-to-apples-hide-my-email/index.html';

  it('Article block exists and has headline + datePublished', () => {
    const blocks = extractJsonLd(path);
    const article = blocks.find((b: any) => b['@type'] === 'Article') as any;
    expect(article).toBeDefined();
    expect(typeof article.headline).toBe('string');
    expect(article.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
