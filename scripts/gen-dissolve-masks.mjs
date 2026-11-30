#!/usr/bin/env node
/**
 * Writes public/fx/dissolve-0..7.png: 64×64 tiles of 4px cells, gray+alpha,
 * opaque cells at 12.5% … 100% density. A cell's threshold is fixed, so every
 * step keeps the cells of the step before: a card "assembles" without flicker.
 * Dependency-free PNG writer (node:zlib + a CRC-32 table).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const SIZE = 64;
const CELL = 4;
const STEPS = 8;

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Stable hash of a cell in [0, 1). */
function hash(x, y) {
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function png(step) {
  const density = (step + 1) / STEPS;
  const rows = [];
  for (let y = 0; y < SIZE; y += 1) {
    const row = Buffer.alloc(1 + SIZE * 2); // filter byte + (gray, alpha) per pixel
    for (let x = 0; x < SIZE; x += 1) {
      const on = hash(Math.floor(x / CELL), Math.floor(y / CELL)) < density;
      row[1 + x * 2] = 0;
      row[2 + x * 2] = on ? 255 : 0;
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 4; // gray + alpha
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(new URL('../public/fx/', import.meta.url), { recursive: true });
for (let step = 0; step < STEPS; step += 1) {
  const data = png(step);
  writeFileSync(new URL(`../public/fx/dissolve-${step}.png`, import.meta.url), data);
  console.log(`dissolve-${step}.png`, data.length, 'bytes');
}
