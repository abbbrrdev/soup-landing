/**
 * Test server that mirrors the judges' setup: copy dist/ to a fresh folder,
 * replace site.json in it with the given data file, then serve that folder
 * as plain static files (no rewrites, no compression) on 127.0.0.1.
 *
 * Usage: node tests/e2e/serve-dataset.mjs <data.json> <port>
 */
import { cpSync, createReadStream, existsSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const [dataFile, portArg] = process.argv.slice(2);
const port = Number(portArg);
const root = resolve('.e2e-sites', String(port));

rmSync(root, { recursive: true, force: true });
cpSync('dist', root, { recursive: true });
cpSync(dataFile, join(root, 'site.json'));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  let file = normalize(join(root, path));
  if (!file.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`serving ${dataFile} on ${port}`));
