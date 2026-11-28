import { readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import matter from 'gray-matter';

// Photo content is regenerated from Glass by scripts/sync-glass.mjs, so build
// tests derive their expectations from src/content/photos instead of
// hardcoding slugs that change whenever photos are added or removed.

export const PHOTOS_DIR = join(process.cwd(), 'src/content/photos');

export interface PhotoFile {
  slug: string;
  data: Record<string, any>;
}

export function loadPhotos(): PhotoFile[] {
  return readdirSync(PHOTOS_DIR)
    .filter(f => f.endsWith('.md'))
    .sort()
    .map(file => ({
      slug: basename(file, '.md'),
      data: matter(readFileSync(join(PHOTOS_DIR, file), 'utf-8')).data,
    }));
}

/** Mirrors collectionSlug() in src/pages/photography/collection/[slug].astro. */
export function collectionSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export const PHOTOS = loadPhotos();
export const PHOTO_SLUGS = PHOTOS.map(p => p.slug);
export const COLLECTION_SLUGS = [
  ...new Set(PHOTOS.map(p => p.data.collection).filter(Boolean).map(collectionSlug)),
];

/** A deterministic photo with a real title and camera EXIF, for meta/JSON-LD checks. */
export const SAMPLE_PHOTO: PhotoFile =
  PHOTOS.find(p => p.data.title !== 'Untitled' && p.data.camera) ?? PHOTOS[0];
