// Sets the public URL used in canonical links, Open Graph tags, the sitemap and robots.txt.
// Usage: npm run set-url -- https://your-domain.com
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const next = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https:\/\/[^\s/]+$/.test(next)) {
  console.error('Usage: npm run set-url -- https://your-domain.com');
  process.exit(1);
}
const marker = path.join(root, '.site-url');
const prev = existsSync(marker) ? (await readFile(marker, 'utf8')).trim() : '__SITE_URL__';
const files = (await readdir(root)).filter((f) => /\.(html|xml|txt|webmanifest)$/.test(f));
let changed = 0;
for (const f of files) {
  const p = path.join(root, f);
  const src = await readFile(p, 'utf8');
  if (!src.includes(prev)) continue;
  await writeFile(p, src.split(prev).join(next));
  changed += 1;
}
await writeFile(marker, next + '\n');
console.log(`Replaced ${prev} with ${next} in ${changed} files.`);
