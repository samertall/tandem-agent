// Static checks: local links and assets exist, anchors resolve, no inline styles or scripts (the CSP forbids them),
// FAQ questions match the structured data, one h1 per page. Usage: npm run check
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = (await readdir(root)).filter((f) => f.endsWith('.html'));
const problems = [];
const fail = (page, msg) => problems.push(`${page}: ${msg}`);

function resolveLocal(ref) {
  const clean = ref.split('#')[0].split('?')[0];
  if (clean === '' || clean === '/') return path.join(root, 'index.html');
  const base = path.join(root, clean);
  if (existsSync(base) && !base.endsWith(path.sep)) return base;
  if (existsSync(base + '.html')) return base + '.html';
  return null;
}

for (const page of pages) {
  const html = await readFile(path.join(root, page), 'utf8');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));

  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const ref = m[1];
    if (/^(https?:|mailto:|tel:|data:)/.test(ref) || ref.startsWith('__SITE_URL__')) continue;
    if (ref.startsWith('#')) { if (ref.length > 1 && !ids.has(ref.slice(1))) fail(page, `missing anchor ${ref}`); continue; }
    if (!resolveLocal(ref)) fail(page, `broken link ${ref}`);
    else if (ref.includes('#')) {
      const target = resolveLocal(ref);
      const frag = ref.split('#')[1];
      if (target.endsWith('.html') && frag) {
        const other = await readFile(target, 'utf8');
        if (!new RegExp(`\\sid="${frag}"`).test(other)) fail(page, `missing anchor ${ref}`);
      }
    }
  }
  if (/\sstyle="/.test(html)) fail(page, 'inline style attribute (blocked by the CSP)');
  for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
    if (!/\ssrc=/.test(m[1]) && !/type="application\/ld\+json"/.test(m[1])) fail(page, 'inline script (blocked by the CSP)');
  }
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) fail(page, 'expected exactly one <h1>');
  const allIds = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dupIds = allIds.filter((id, i) => allIds.indexOf(id) !== i);
  if (dupIds.length) fail(page, 'duplicate id: ' + [...new Set(dupIds)].join(', '));
  if (!/<title>[^<]{10,}<\/title>/.test(html)) fail(page, 'missing or short <title>');
  if (!/<meta name="description"/.test(html)) fail(page, 'missing meta description');

  if (page === 'index.html') {
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    if (!ld) fail(page, 'missing JSON-LD');
    else {
      let data;
      try { data = JSON.parse(ld[1]); } catch (e) { fail(page, 'JSON-LD is not valid JSON'); }
      if (data) {
        const faq = data['@graph'].find((n) => n['@type'] === 'FAQPage');
        const ld_q = faq.mainEntity.map((q) => q.name);
        const html_q = [...html.matchAll(/<summary>([^<]+)<\/summary>/g)].map((m) => m[1]);
        if (JSON.stringify(ld_q) !== JSON.stringify(html_q)) fail(page, 'FAQ questions differ between the page and the structured data');
      }
    }
  }
}

for (const f of ['robots.txt', 'sitemap.xml', 'site.webmanifest', 'vercel.json', 'api/waitlist.js', 'assets/favicon.svg', 'assets/og.png']) {
  if (!existsSync(path.join(root, f))) problems.push(`missing file ${f}`);
}

if (problems.length) { console.error(problems.map((p) => '✗ ' + p).join('\n')); process.exit(1); }
console.log(`✓ ${pages.length} pages passed`);
