#!/usr/bin/env node
// node tools/new-article.mjs "Title" theme-slug "YYYY-MM-DD(optional)"
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [title, theme, date] = process.argv.slice(2);
const themes = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/themes.json'), 'utf8')).map((t) => t.slug);
if (!title || !themes.includes(theme)) { console.error(`usage: new-article.mjs "Title" <theme>\nthemes: ${themes.join(', ')}`); process.exit(1); }
const slug = title.toLowerCase().replace(/[’']/g, '').replace(/\$/g, 's').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70).replace(/-$/, '');
const d = date || new Date().toISOString().slice(0, 10);
const f = path.join(ROOT, 'content/articles', `${slug}.md`);
if (fs.existsSync(f)) { console.error('exists: ' + f); process.exit(1); }
fs.writeFileSync(f, `---\ntitle: ${title}\nslug: ${slug}\ntheme: ${theme}\ndate: ${d}\ndescription: (one sentence, 110-160 characters, no hype)\ndek: (one or two sentences shown on cards and under the headline)\n---\n(Write the article here. Use ## for sections. End with a "## Sources and notes" list if you cite anything.)\n`);
console.log(f);
