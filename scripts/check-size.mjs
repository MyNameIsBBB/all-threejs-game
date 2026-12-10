// Budget: at most 350 KB of gzipped JavaScript per page, and no test hooks in production.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT = 350 * 1024;
const pages = ['index.html', ...readdirSync('games').map((g) => `games/${g}/index.html`)];
let failed = false;
for (const page of pages) {
  const html = readFileSync(join('dist', page), 'utf8');
  const scripts = [...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => join('dist', dirname(page), m[1]));
  const size = scripts.reduce((sum, file) => sum + gzipSync(readFileSync(file)).length, 0);
  console.log(`${size > LIMIT ? 'FAIL' : 'ok  '} ${page.padEnd(32)} ${(size / 1024).toFixed(1)} KB`);
  failed ||= size > LIMIT;
}
for (const file of readdirSync('dist/assets').filter((f) => f.endsWith('.js'))) {
  if (readFileSync(`dist/assets/${file}`, 'utf8').includes('__game')) {
    console.log(`FAIL test hook found in ${file}`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
