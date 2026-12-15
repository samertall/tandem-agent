// Adds ?v=<content hash> to the CSS and JS links in every page, so a browser never mixes new HTML with old cached assets.
// Usage: npm run stamp        (run before committing; npm run check fails if a stamp is stale)
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = ['index.html', 'privacy.html', 'terms.html', '404.html'];
const check = process.argv.includes('--check');
let stale = 0;

for (const page of pages) {
  const file = path.join(root, page);
  let html = await readFile(file, 'utf8');
  const out = [];
  const re = /(href|src)="(\/assets\/(?:css|js)\/[^"?]+)(?:\?v=[0-9a-f]+)?"/g;
  let last = 0, m;
  while ((m = re.exec(html))) {
    const hash = createHash('sha256').update(await readFile(path.join(root, m[2]))).digest('hex').slice(0, 8);
    out.push(html.slice(last, m.index), `${m[1]}="${m[2]}?v=${hash}"`);
    last = m.index + m[0].length;
  }
  out.push(html.slice(last));
  const next = out.join('');
  if (next !== html) { stale++; if (!check) await writeFile(file, next); }
}
if (check && stale) { console.error('✗ asset version stamps are stale. Run: npm run stamp'); process.exit(1); }
console.log(check ? '✓ asset stamps current' : `✓ stamped ${stale} page(s)`);
