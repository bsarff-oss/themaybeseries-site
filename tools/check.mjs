#!/usr/bin/env node
// Sanity checks on the built site in ./docs: front matter sanity, leftover placeholders, broken internal links, missing sitemap entries.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const DOCS = path.join(ROOT, 'docs');
let bad = 0; const fail = (m) => { console.error('FAIL ' + m); bad++; };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(DOCS); const html = files.filter((f) => f.endsWith('.html'));
const sitemap = fs.readFileSync(path.join(DOCS, 'sitemap.xml'), 'utf8');
for (const f of html) {
  const t = fs.readFileSync(f, 'utf8'); const rp = path.relative(DOCS, f);
  if (/lorem ipsum|\(Write the article here|\(one sentence|TODO|PLACEHOLDER/i.test(t)) fail(`${rp}: placeholder text`);
  if (!/<title>.+<\/title>/.test(t) || !/name="description" content="[^"]{40,}/.test(t)) fail(`${rp}: title/description`);
  if (!/<link rel="canonical"/.test(t)) fail(`${rp}: canonical`);
  if (rp === '404.html') continue;
  for (const m of t.matchAll(/(?:href|src)="([^"#]+)(?:#[^"]*)?"/g)) {
    const u = m[1]; if (/^(https?:|mailto:|data:|\/\/)/.test(u)) continue;
    let target = path.resolve(path.dirname(f), u); if (u.endsWith('/')) target = path.join(target, 'index.html');
    if (!fs.existsSync(target)) fail(`${rp}: broken link ${u}`);
  }
}
for (const f of html) { const rp = path.relative(DOCS, f); if (rp.startsWith('articles/') && !sitemap.includes('/' + path.dirname(rp) + '/')) fail(`${rp}: not in sitemap`); }
console.log(bad ? `${bad} problem(s)` : `OK: ${html.length} pages checked`); process.exit(bad ? 1 : 0);
