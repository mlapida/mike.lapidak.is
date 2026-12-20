// Regenerates the brand assets in public/ from the LAP mark geometry.
// Run with: node scripts/build-brand-assets.mjs
// The mark is drawn, not typeset, so nothing here depends on a font.
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const INK = '#1a1814';
const PAPER = '#f8f6f1';
const INK_100 = '#f0ede6';
const MUTED = '#a39c92';
const BORDER = '#d6d1c8';

// Single-line capitals on a 20 unit cap height: [advance width, path].
const GLYPHS = {
  M: [16, 'M0 20V0L8 13L16 0V20'],
  L: [10, 'M0 0V20H10'],
  A: [16, 'M0 20L8 0L16 20M3 12.5H13'],
  P: [11, 'M0 20V0H5.5A5.5 5.5 0 0 1 5.5 11H0'],
  I: [0, 'M0 0V20'],
  D: [13, 'M0 0V20H3A10 10 0 0 0 3 0H0'],
  K: [11, 'M0 0V20M11 0L0 12M4 8L11.5 20'],
  S: [11, 'M9.8 2.5A5 5 0 1 0 5.5 10A5 5 0 1 1 1.2 17.5'],
  ' ': [5, ''],
};
const KERN = { DA: -2.5, LA: -2.5, AP: -1, AK: -1, KI: -0.5 };
const GAP = 5.5;

/** Lay out a word; returns positioned paths, any full stops, and the width. */
function layout(text) {
  let x = 0;
  const paths = [];
  const dots = [];
  [...text].forEach((ch, i) => {
    if (i) x += KERN[text[i - 1] + ch] ?? 0;
    if (ch === '.') {
      dots.push(x + 1);
      x += 2 + GAP;
      return;
    }
    const [w, d] = GLYPHS[ch];
    if (d) paths.push({ i, d: `<path transform="translate(${x} 0)" d="${d}"/>` });
    x += w + GAP;
  });
  return { paths, dots, width: x - GAP };
}

const stroke = (color, sw) =>
  `fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`;

/** The split LAP: a 6 unit band through the letters sits 3 units right. */
function splitLap({ color, sw = 2.4, id = 'lap' }) {
  const { paths, width } = layout('LAP');
  const d = paths.map((p) => p.d).join('');
  return {
    width: width + 3,
    svg:
      `<clipPath id="${id}-rest"><rect x="-10" y="-6" width="${width + 30}" height="13.5"/>` +
      `<rect x="-10" y="13.5" width="${width + 30}" height="14"/></clipPath>` +
      `<clipPath id="${id}-band"><rect x="-10" y="7.5" width="${width + 30}" height="6"/></clipPath>` +
      `<g ${stroke(color, sw)}><g clip-path="url(#${id}-rest)">${d}</g>` +
      `<g clip-path="url(#${id}-band)"><g transform="translate(3 0)">${d}</g></g></g>`,
  };
}

// 16 unit favicon: the plate is split, the L stays whole. Every edge on a pixel.
const faviconShapes = (plate, letter) =>
  `<path class="plate" fill="${plate}" d="M0 0h14v6h2v4h-2v6H0v-6h2V6H0z"/>` +
  `<path class="letter" fill="${letter}" d="M4 3h3v7h4v3H4z"/>`;

const faviconSvg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">` +
  `<style>.plate{fill:${INK}}.letter{fill:${PAPER}}` +
  `@media (prefers-color-scheme:dark){.plate{fill:${INK_100}}.letter{fill:${INK}}}</style>` +
  `${faviconShapes(INK, PAPER)}</svg>\n`;

const faviconStatic = (size) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="${size}" height="${size}" shape-rendering="crispEdges">${faviconShapes(INK, PAPER)}</svg>`,
  );

// Touch icon: the full split LAP on a square ink plate (iOS rounds the corners).
function touchIconSvg(size) {
  const lap = splitLap({ color: PAPER, sw: 2.6 });
  const side = lap.width + 22;
  const x0 = -(side - lap.width) / 2;
  const y0 = -(side - 20) / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${side} ${side}" width="${size}" height="${size}">` +
      `<rect x="${x0}" y="${y0}" width="${side}" height="${side}" fill="${INK}"/>${lap.svg}</svg>`,
  );
}

// Social card: paper ground, hairline frame, the mark, and the long form
// with M. LAP in ink and the rest of the surname stepped back.
function socialCardSvg() {
  const lap = splitLap({ color: INK, sw: 2.2 });
  const name = layout('M. LAPIDAKIS');
  const bright = name.paths.filter((p) => p.i <= 5).map((p) => p.d).join('');
  const dim = name.paths.filter((p) => p.i > 5).map((p) => p.d).join('');
  const lapScale = 9;
  const nameScale = 2.1;
  const lapX = (1200 - lap.width * lapScale) / 2;
  const nameX = (1200 - name.width * nameScale) / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">` +
      `<rect width="1200" height="630" fill="${PAPER}"/>` +
      `<rect x="28.5" y="28.5" width="1143" height="573" fill="none" stroke="${BORDER}"/>` +
      `<g transform="translate(${lapX} 178) scale(${lapScale})">${lap.svg}</g>` +
      `<g transform="translate(${nameX} 432) scale(${nameScale})">` +
      `<g ${stroke(MUTED, 1.9)}>${dim}</g><g ${stroke(INK, 1.9)}>${bright}</g>` +
      name.dots.map((x) => `<circle cx="${x}" cy="19" r="1.6" fill="${INK}"/>`).join('') +
      `</g></svg>`,
  );
}

/** Minimal ICO container holding PNG images. */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size, 0);
    e.writeUInt8(size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

const png = (svg) => sharp(svg).png().toBuffer();
const out = (name) => new URL(`../public/${name}`, import.meta.url);

const [p16, p32] = await Promise.all([png(faviconStatic(16)), png(faviconStatic(32))]);
await Promise.all([
  writeFile(out('favicon.svg'), faviconSvg),
  writeFile(out('favicon-16x16.png'), p16),
  writeFile(out('favicon-32x32.png'), p32),
  writeFile(out('favicon.ico'), ico([{ size: 16, data: p16 }, { size: 32, data: p32 }])),
  png(touchIconSvg(180)).then((b) => writeFile(out('apple-touch-icon.png'), b)),
  sharp(socialCardSvg()).jpeg({ quality: 90, mozjpeg: true }).toFile(out('social-card.jpg').pathname),
]);
console.log('Brand assets written to public/.');
