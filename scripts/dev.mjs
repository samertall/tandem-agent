// Zero-dependency dev server. Serves the site with the headers from vercel.json and runs api/waitlist.js.
// Usage: npm run dev   (PORT=3000 by default)
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
const port = Number(process.env.PORT) || 3000;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json'
};
const hidden = ['scripts', 'design', 'api', 'node_modules', '.git'];

function headersFor(p) {
  const out = {};
  for (const rule of cfg.headers || []) {
    const re = new RegExp('^' + rule.source.replace(/\(\.\*\)/g, '.*') + '$');
    if (re.test(p)) for (const h of rule.headers) out[h.key] = h.value;
  }
  return out;
}
async function exists(f) { try { return (await stat(f)).isFile(); } catch { return false; } }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);

  if (p === '/api/waitlist' || p === '/api/contact') {
    const mod = '../api/' + p.split('/').pop() + '.js';
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch { req.body = undefined; }
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    delete require.cache[require.resolve(mod)];
    return require(mod)(req, res);
  }

  let rel = p === '/' ? '/index.html' : p;
  let file = path.join(root, rel);
  if (!file.startsWith(root)) { res.statusCode = 403; return res.end('Forbidden'); }
  const first = rel.split('/')[1] || '';
  if (hidden.includes(first) || first.startsWith('.')) file = path.join(root, '__none__');
  if (!(await exists(file)) && !path.extname(rel)) file = path.join(root, rel + '.html');

  let status = 200;
  if (!(await exists(file))) { file = path.join(root, '404.html'); status = 404; }
  const buf = await readFile(file);
  res.writeHead(status, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', ...headersFor(p) });
  res.end(buf);
});
server.listen(port, () => console.log(`Tandem site on http://localhost:${port}`));
