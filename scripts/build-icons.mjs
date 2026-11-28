#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
/**
 * Icon build: `apps/web/public/icon.svg` is the only brand artwork in the repository.
 *
 * Every raster (the PWA icons, the apple-touch icon, the favicon ICO) is generated from it here,
 * and the hashes are recorded in `apps/web/public/icons.manifest.json`. `--check` proves in CI
 * that the derivatives still match the SVG and that no source file hard-codes an icon path
 * instead of naming `BRAND` in `packages/shared/src/brand.ts`. To change the logo: edit
 * `icon.svg`, run `node scripts/build-icons.mjs`, commit all of it.
 *
 * Rasterising needs `rsvg-convert` (Homebrew `librsvg`, Debian `librsvg2-bin`). `--check` never
 * rasterises, so CI needs no native dependency.
 *
 * Run: node scripts/build-icons.mjs [--check]
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = resolve(ROOT, 'apps/web/public');
const MASTER = resolve(PUBLIC, 'icon.svg');
const MANIFEST = resolve(PUBLIC, 'icons.manifest.json');

/** Every derivative, and the surface each one is for. */
const PNG = [
  { file: 'icon-192.png', size: 192, why: 'PWA "any", notification icon' },
  { file: 'icon-512.png', size: 512, why: 'PWA "maskable", install prompt' },
  { file: 'apple-touch-icon.png', size: 180, why: 'iOS home screen' },
];
const ICO_SIZES = [32, 48];

/**
 * Two files cannot import anything and must therefore write icon paths by hand: the static
 * `index.html` and `vite.config.ts` (which Vite loads in plain Node before any bundler). For
 * those, every icon path they name is checked against the build outputs instead of being
 * banned; any other source file must go through `Logo` or `BRAND`.
 */
const STATIC_MENTIONS = ['apps/web/index.html', 'apps/web/vite.config.ts'];
/** Source trees the hard-coded-path scan walks. */
const SCAN = ['apps/web/src', 'apps/server/src', ...STATIC_MENTIONS];
const ICON_PATH = /\/(icon(-\d+)?\.(?:svg|png)|apple-touch-icon\.png|favicon\.(?:ico|svg))/g;

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

function render(size) {
  try {
    // No `-o`: rsvg-convert writes the PNG to stdout when no output file is given.
    return execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), MASTER], {
      maxBuffer: 32 * 1024 * 1024,
    });
  } catch (err) {
    if (err.code === 'ENOENT') {
      console.error(
        'build-icons: rsvg-convert not found.\n' +
          '  macOS:  brew install librsvg\n' +
          '  Debian: sudo apt-get install librsvg2-bin',
      );
      process.exit(1);
    }
    throw err;
  }
}

/** An ICO container whose payloads are PNGs (valid since Vista, and what browsers expect). */
function ico(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // 1 = icon
  header.writeUInt16LE(entries.length, 4);
  let offset = 6 + 16 * entries.length;
  const dir = entries.map(({ size, png }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size, 0); // 0 would mean 256; every size here is smaller
    e.writeUInt8(size, 1);
    e.writeUInt8(0, 2); // palette
    e.writeUInt8(0, 3); // reserved
    e.writeUInt16LE(1, 4); // colour planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    return e;
  });
  return Buffer.concat([header, ...dir, ...entries.map((e) => e.png)]);
}

/** Every file under `dir` (or `dir` itself when it is a file), relative to the repo root. */
function walk(dir) {
  const abs = resolve(ROOT, dir);
  let st;
  try {
    st = statSync(abs);
  } catch {
    return [];
  }
  if (st.isFile()) return [dir];
  const out = [];
  for (const name of readdirSync(abs)) {
    out.push(...walk(join(dir, name)));
  }
  return out;
}

function hardCodedPaths(outputFiles) {
  const problems = [];
  for (const file of SCAN.flatMap(walk)) {
    if (!/\.(ts|tsx|mjs|js|html)$/.test(file)) continue;
    const staticFile = STATIC_MENTIONS.includes(file);
    const lines = readFileSync(resolve(ROOT, file), 'utf8').split('\n');
    lines.forEach((line, i) => {
      // Skip comments: a doc comment naming the master file is not a reference.
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      for (const hit of line.match(ICON_PATH) ?? []) {
        if (!staticFile) {
          problems.push(`${file}:${i + 1} names ${hit}; use Logo or BRAND`);
        } else if (!outputFiles.has(hit.slice(1))) {
          problems.push(`${file}:${i + 1} names ${hit}, which build-icons.mjs does not produce`);
        }
      }
    });
  }
  return problems;
}

const svg = readFileSync(MASTER);
const manifestHash = sha(svg);
/** Every icon filename this script produces, for validating the two static files. */
const OUTPUT_FILES = new Set(['icon.svg', ...PNG.map((p) => p.file), 'favicon.ico']);

if (process.argv.includes('--check')) {
  const problems = [...hardCodedPaths(OUTPUT_FILES)];
  let recorded;
  try {
    recorded = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  } catch {
    problems.push('icons.manifest.json is missing. Run: node scripts/build-icons.mjs');
  }
  if (recorded) {
    if (recorded.source?.sha256 !== manifestHash) {
      problems.push(
        'icon.svg changed since the rasters were built. Run: node scripts/build-icons.mjs',
      );
    }
    for (const file of [...OUTPUT_FILES].filter((f) => f !== 'icon.svg')) {
      let onDisk;
      try {
        onDisk = readFileSync(resolve(PUBLIC, file));
      } catch {
        problems.push(`${file} is missing. Run: node scripts/build-icons.mjs`);
        continue;
      }
      if (sha(onDisk) !== recorded.outputs?.[file]?.sha256) {
        problems.push(`${file} does not match the build. Run: node scripts/build-icons.mjs`);
      }
    }
  }
  if (problems.length) {
    for (const p of problems) console.error(`icon-drift ${p}`);
    process.exit(1);
  }
  console.log('icons: rasters match icon.svg, no icon path is hard-coded');
  process.exit(0);
}

const outputs = PNG.map(({ file, size, why }) => ({ file, size, why, buf: render(size) }));
outputs.push({
  file: 'favicon.ico',
  size: ICO_SIZES,
  why: 'browser tabs and bookmarks',
  buf: ico(ICO_SIZES.map((size) => ({ size, png: render(size) }))),
});

const manifest = {
  $comment: 'Generated by scripts/build-icons.mjs from icon.svg. Do not edit the rasters by hand.',
  source: { file: 'icon.svg', sha256: manifestHash },
  outputs: Object.fromEntries(outputs.map((o) => [o.file, { sizes: o.size, sha256: sha(o.buf) }])),
};

for (const { file, buf } of outputs) writeFileSync(resolve(PUBLIC, file), buf);
writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(
  `icons: wrote ${outputs.map((o) => o.file).join(', ')} from icon.svg (${svg.length} bytes)`,
);
console.log(`icons: ${relative(ROOT, MANIFEST)} records their hashes for --check`);
