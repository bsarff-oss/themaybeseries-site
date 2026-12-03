#!/usr/bin/env node
// Sanity checks on the built site in ./docs: front matter sanity, leftover placeholders, raw Markdown left in rendered pages,
// broken internal links, missing sitemap entries. Add --external to also check outbound links.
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
  // Raw Markdown that survived rendering shows up as literal text on the page. Check visible text only.
  const visible = t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ');
  for (const [re, what] of [[/\]\(/, '"](" link syntax'], [/\[[^\]\n]{1,200}\]\s*\(/, '[text](url) link'], [/\*\*/, '"**" bold'], [/(^|[\s(])\*[^\s*][^*\n]{0,200}\*(?=[\s.,;:!?)]|$)/, '*italic*'], [/(^|\s)__?[A-Za-z][^_\n]{0,200}__?(?=[\s.,;:!?]|$)/, '_italic_/__bold__'], [/^\s*#{1,6}\s+\S/m, '# heading']]) {
    const m = visible.match(re); if (m) fail(`${rp}: raw Markdown (${what}) near "${visible.slice(Math.max(0, m.index - 30), m.index + 50).replace(/\s+/g, ' ').trim()}"`);
  }
  if (rp === '404.html') continue;
  for (const m of t.matchAll(/(?:href|src)="([^"#]+)(?:#[^"]*)?"/g)) {
    const u = m[1]; if (/^(https?:|mailto:|data:|\/\/)/.test(u)) continue;
    let target = path.resolve(path.dirname(f), u); if (u.endsWith('/')) target = path.join(target, 'index.html');
    if (!fs.existsSync(target)) fail(`${rp}: broken link ${u}`);
  }
}
// Optional: node tools/check.mjs --external  -> also checks every external http(s) link responds (needs network).
if (process.argv.includes('--external')) {
  const ext = new Map();
  for (const f of html) for (const m of fs.readFileSync(f, 'utf8').matchAll(/<a [^>]*href="(https?:[^"]+)"/g)) { const u = m[1].replace(/&amp;/g, '&'); if (!ext.has(u)) ext.set(u, path.relative(DOCS, f)); }
  const skip = /^https?:\/\/(themaybeseries\.com|www\.themaybeseries\.com|app\.kit\.com)\b/;
  for (const [u, where] of ext) {
    if (skip.test(u)) continue;
    let st = 0;
    for (const method of ['HEAD', 'GET']) { try { const r = await fetch(u, { method, redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (link check)' }, signal: AbortSignal.timeout(20000) }); st = r.status; if (st < 400) break; } catch (e) { st = 0; } }
    if (st >= 400 || st === 0) { if (st === 403 || st === 429) console.warn(`WARN ${where}: ${u} -> ${st} (bot-blocked? check by hand)`); else fail(`${where}: external link ${u} -> ${st || 'no response'}`); }
  }
}
for (const f of html) { const rp = path.relative(DOCS, f); if (rp.startsWith('articles/') && !sitemap.includes('/' + path.dirname(rp) + '/')) fail(`${rp}: not in sitemap`); }
console.log(bad ? `${bad} problem(s)` : `OK: ${html.length} pages checked`); process.exit(bad ? 1 : 0);
