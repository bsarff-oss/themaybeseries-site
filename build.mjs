#!/usr/bin/env node
// Tiny zero-dependency static site generator for themaybeseries.com
// Usage: node build.mjs        -> writes the site into ./docs (GitHub Pages "main /docs")
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'docs');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const themes = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/themes.json'), 'utf8'));
const SITE = cfg.siteUrl.replace(/\/$/, '');
const OG_IMAGE = '/assets/og.jpg';
const YEAR = new Date().getFullYear();

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

// ---------- tiny markdown ----------
function inline(s) {
  s = esc(s);
  // Links: [text](url). Any URL except javascript:, including relative ones like ../slug/ and
  // URLs with one level of balanced parentheses, e.g. https://en.wikipedia.org/wiki/Foo_(bar).
  s = s.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (m, t, u) => {
    if (/^javascript:/i.test(u)) return m;
    const ext = /^https?:/.test(u);
    return `<a href="${u}"${ext ? ' rel="noopener" target="_blank"' : ''}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>');
  return s;
}
function md(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = []; let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(#{2,3})\s+(.*)$/))) {
      const lvl = m[1].length; const text = m[2];
      const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      out.push(`<h${lvl} id="${id}">${inline(text)}</h${lvl}>`); i++; continue;
    }
    if (/^---+$/.test(l.trim())) { out.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(l)) {
      const b = []; while (i < lines.length && /^>\s?/.test(lines[i])) b.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${md(b.join('\n'))}</blockquote>`); continue;
    }
    if (/^\s*[-*]\s+/.test(l)) {
      const b = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) b.push(lines[i++].replace(/^\s*[-*]\s+/, ''));
      out.push('<ul>' + b.map((x) => `<li>${inline(x)}</li>`).join('') + '</ul>'); continue;
    }
    if (/^\s*\d+\.\s+/.test(l)) {
      const b = []; while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) b.push(lines[i++].replace(/^\s*\d+\.\s+/, ''));
      out.push('<ol>' + b.map((x) => `<li>${inline(x)}</li>`).join('') + '</ol>'); continue;
    }
    const b = []; while (i < lines.length && lines[i].trim() && !/^(#{2,3}\s|>|\s*[-*]\s|\s*\d+\.\s|---+$)/.test(lines[i])) b.push(lines[i++]);
    out.push(`<p>${b.map(inline).join('<br>')}</p>`);
  }
  return out.join('\n');
}

// ---------- load content ----------
function parseFront(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('missing front matter');
  const meta = {}; for (const line of m[1].split('\n')) { const k = line.indexOf(':'); if (k > 0) meta[line.slice(0, k).trim()] = line.slice(k + 1).trim(); }
  return { meta, body: m[2] };
}
const articleDir = path.join(ROOT, 'content/articles');
const themeBySlug = Object.fromEntries(themes.map((t) => [t.slug, t]));
const articles = fs.readdirSync(articleDir).filter((f) => f.endsWith('.md')).map((f) => {
  const { meta, body } = parseFront(fs.readFileSync(path.join(articleDir, f), 'utf8'));
  for (const k of ['title', 'slug', 'theme', 'date', 'description']) if (!meta[k]) throw new Error(`${f}: missing ${k}`);
  if (!themeBySlug[meta.theme]) throw new Error(`${f}: unknown theme ${meta.theme}`);
  if (meta.description.length > 170) console.warn(`WARN ${f}: description ${meta.description.length} chars (aim <=160)`);
  const words = body.split(/\s+/).length;
  return { ...meta, body, words, minutes: Math.max(1, Math.round(words / 230)), html: md(body) };
}).sort((a, b) => (b.date + b.slug).localeCompare(a.date + a.slug));

// ---------- layout ----------
const rel = (depth) => (depth === 0 ? './' : '../'.repeat(depth));
function signupBlock(root, id = 'signup') {
  const s = cfg.signup || {};
  const live = !!s.action;
  const hidden = Object.entries(s.hiddenFields || {}).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
  const firstName = s.firstNameField || 'fields[first_name]';
  const lastName = s.lastNameField || 'fields[last_name]';
  const emailName = s.emailField || 'email_address';
  return `<section class="signup" id="${id}" aria-labelledby="${id}-h">
  <div class="wrap narrow">
    <p class="eyebrow">The list</p>
    <h2 id="${id}-h">Get the next page, and the book news.</h2>
    <p>One short note when there’s something worth reading. No streaks, no guilt, no “last chance.”</p>
    ${live ? `<form action="${esc(s.action)}" method="${esc(s.method || 'post')}" class="signup-form" accept-charset="utf-8">
      <div class="names">
        <div class="field">
          <label for="${id}-first">First name</label>
          <input id="${id}-first" type="text" name="${esc(firstName)}" autocomplete="given-name" required>
        </div>
        <div class="field">
          <label for="${id}-last">Last name</label>
          <input id="${id}-last" type="text" name="${esc(lastName)}" autocomplete="family-name" required>
        </div>
      </div>
      <div class="field">
        <label for="${id}-email">Email</label>
        <input id="${id}-email" type="email" name="${esc(emailName)}" autocomplete="email" required>
      </div>
      ${hidden}
      <button type="submit" class="btn">Sign me up</button>
      <p class="fine">No spam. Unsubscribe anytime.</p>
    </form>` : `<p class="soon" role="status"><strong>The email list opens soon.</strong> In the meantime, the <a href="${root}feed.xml">RSS feed</a> will tell you when a new page goes up.</p>`}
  </div>
</section>`;
}

function layout({ rootOverride, depth, title, description, canonicalPath, body, type = 'website', jsonld = [], noindex = false, bodyClass = '', ogImage = OG_IMAGE }) {
  const root = rootOverride || rel(depth);
  const url = SITE + canonicalPath;
  const fullTitle = title === cfg.siteName ? `${cfg.siteName}: short books for becoming more honest and more free` : `${title} | ${cfg.siteName}`;
  const ld = jsonld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
${noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<meta name="theme-color" content="#f5efe3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#14110f" media="(prefers-color-scheme: dark)">
<meta name="p:domain_verify" content="7800475ba26c6d4be91b3fd7504ff7a5"/>
<meta property="og:site_name" content="${esc(cfg.siteName)}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="${cfg.locale}">
${cfg.ogImage ? `<meta property="og:image" content="${SITE}${ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">` : ''}
<meta name="twitter:card" content="${cfg.ogImage ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
${cfg.ogImage ? `<meta name="twitter:image" content="${SITE}${ogImage}">` : ''}
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.siteName)}" href="${root}feed.xml">
<link rel="stylesheet" href="${root}assets/style.css">
${ld}
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap bar">
    <a class="brand" href="${root}" aria-label="The Maybe Series, home"><span class="brand-m">Maybe</span><span class="brand-q">?</span><span class="brand-s">the series</span></a>
    <nav aria-label="Main"><ul>
      <li><a href="${root}library/">Library</a></li>
      <li><a href="${root}themes/">Themes</a></li>
      <li><a href="${root}books/">Books</a></li>
      <li><a href="${root}about/">About</a></li>
      <li><a class="pill" href="${root}#signup">Get updates</a></li>
    </ul></nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <p class="rule">The title gets to be rude.<br>The writing has to be fair.</p>
    <div class="cols">
      <div><p class="fine"><strong>${esc(cfg.siteName)}</strong><br>${esc(cfg.tagline)}</p></div>
      <nav aria-label="Footer"><ul>
        <li><a href="${root}library/">Library</a></li><li><a href="${root}themes/">Themes</a></li><li><a href="${root}books/">Books</a></li><li><a href="${root}about/">About</a></li><li><a href="${root}feed.xml">RSS</a></li>
      </ul></nav>
    </div>
    <p class="fine">&copy; ${YEAR} ${esc(cfg.publisher)}. Book titles on this site are working titles for books in development.</p>
  </div>
</footer>
<script>
(function(){
  var links=document.querySelectorAll('a[rel~="sponsored"],a.affiliate');
  for (var i=0;i<links.length;i++){
    var a=links[i];
    if (!a.getAttribute('data-goatcounter-click')) a.setAttribute('data-goatcounter-click', a.href || 'affiliate');
  }
  document.addEventListener('submit', function(e){
    var f=e.target;
    if (!f || !f.classList || !f.classList.contains('signup-form')) return;
    if (window.goatcounter && window.goatcounter.count) {
      window.goatcounter.count({path:'signup', title:'Email signup', event:true});
    }
  }, true);
})();
</script>
<script data-goatcounter="https://themaybeseries.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
</body>
</html>
`;
}

const write = (rp, content) => { const f = path.join(OUT, rp); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };
const articleUrl = (a) => `/articles/${a.slug}/`;
const card = (a, root) => `<article class="card"><p class="meta"><a class="tag" href="${root}themes/${a.theme}/">${esc(themeBySlug[a.theme].name)}</a> <span>${fmtDate(a.date)} · ${a.minutes} min read</span></p>
<h3><a href="${root}articles/${a.slug}/">${esc(a.title)}</a></h3><p>${esc(a.dek || a.description)}</p></article>`;
const crumbLD = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })) });
const orgLD = { '@type': 'Organization', name: cfg.siteName, url: SITE + '/', parentOrganization: { '@type': 'Organization', name: cfg.publisher } };

// reset output (keep nothing stale)
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true, filter: (src) => !src.endsWith('og.png') && (cfg.ogImage || !src.endsWith('og.jpg')) });
const urls = []; // for sitemap: [path, lastmod]
const latestDate = articles[0]?.date || new Date().toISOString().slice(0, 10);

// ---------- home ----------
{
  const root = rel(0); const feat = articles[0]; const rest = articles.slice(1, 5);
  const body = `<section class="hero">
  <div class="wrap">
    <p class="eyebrow">The Maybe Series</p>
    <h1><span class="big">Maybe</span> it’s not them<span class="q">.</span></h1>
    <p class="lede">Become more honest so you can become more free.</p>
    <p class="cta"><a class="btn" href="${root}articles/${feat.slug}/">Read the first page</a> <a class="btn ghost" href="#signup">Join the list</a></p>
  </div>
</section>
<section class="band">
  <div class="wrap narrow"><p class="quote">Short books about the beliefs that helped us get here—and whether they deserve to come with us.</p>
  <p>We challenge the story you tell yourself, never your basic worth. <a href="${root}about/#the-editorial-rule">Read our editorial rule</a>.</p></div>
</section>
<section class="wrap latest" aria-labelledby="latest-h">
  <h2 id="latest-h">Start here</h2>
  <article class="feature"><p class="meta"><a class="tag" href="${root}themes/${feat.theme}/">${esc(themeBySlug[feat.theme].name)}</a> <span>${fmtDate(feat.date)} · ${feat.minutes} min read</span></p>
  <h3><a href="${root}articles/${feat.slug}/">${esc(feat.title)}</a></h3><p>${esc(feat.dek || feat.description)}</p><p><a class="more" href="${root}articles/${feat.slug}/">Read it →</a></p></article>
  ${rest.length ? `<div class="grid">${rest.map((a) => card(a, root)).join('')}</div>` : ''}
  <p><a class="more" href="${root}library/">Browse the whole library →</a></p>
</section>
<section class="wrap themes" aria-labelledby="themes-h">
  <h2 id="themes-h">Pick a belief to question</h2>
  <ul class="theme-list">${themes.map((t) => {
    const n = articles.filter((a) => a.theme === t.slug).length;
    return `<li><a href="${root}themes/${t.slug}/"><strong>${esc(t.name)}</strong><span>${esc(t.short)}</span><em>${n ? n + (n === 1 ? ' page' : ' pages') : 'coming soon'}</em></a></li>`;
  }).join('')}</ul>
</section>
<section class="wrap books-teaser" aria-labelledby="bk-h">
  <h2 id="bk-h">The first book, in development</h2>
  <p class="bk-title">Maybe You’re the A$$hole</p>
  <p class="bk-sub">A Field Guide to Your Own Blind Spots</p>
  <p>Good people can be difficult people. This book looks at the gap between how we explain our intentions and how others experience our impact, and it’s just as clear about when you’re <em>not</em> the problem. Working title, not final. <a href="${root}books/">See the lineup →</a></p>
</section>
${signupBlock(root)}`;
  write('index.html', layout({
    depth: 0, title: cfg.siteName, description: cfg.description, canonicalPath: '/', body, bodyClass: 'home',
    jsonld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: cfg.siteName, url: SITE + '/', description: cfg.description, inLanguage: 'en-US', publisher: orgLD }]
  }));
  urls.push(['/', latestDate]);
}

// ---------- library ----------
{
  const root = rel(1);
  const body = `<section class="page-head"><div class="wrap"><p class="eyebrow">Library</p><h1>Every page, newest first</h1><p class="lede">Short pieces from and around the Maybe Series books. Each one ends with a small choice, not a pep talk.</p></div></section>
<section class="wrap"><div class="grid">${articles.map((a) => card(a, root)).join('')}</div></section>
${signupBlock(root)}`;
  write('library/index.html', layout({ depth: 1, title: 'Library', description: 'Every page in the Maybe Series library: honest, funny, fair essays on blind spots, people-pleasing, ambition, help, honesty, and control.', canonicalPath: '/library/', body,
    jsonld: [crumbLD([['Home', '/'], ['Library', '/library/']])] }));
  urls.push(['/library/', latestDate]);
}

// ---------- themes index + each theme ----------
{
  const root = rel(1);
  const body = `<section class="page-head"><div class="wrap"><p class="eyebrow">Themes</p><h1>Seven beliefs worth a second look</h1><p class="lede">Each theme is a virtue that, pushed too far, starts to cost you. Pick the one that made you wince.</p></div></section>
<section class="wrap"><ul class="theme-list big">${themes.map((t) => {
    const n = articles.filter((a) => a.theme === t.slug).length;
    return `<li><a href="${root}themes/${t.slug}/"><strong>${esc(t.name)}</strong><span>${esc(t.short)}</span><em>${n ? n + (n === 1 ? ' page' : ' pages') : 'coming soon'}</em></a></li>`;
  }).join('')}</ul></section>
${signupBlock(root)}`;
  write('themes/index.html', layout({ depth: 1, title: 'Themes', description: 'Seven themes of the Maybe Series: blind spots, saying yes to everything, never having enough, doing it alone, honesty as cruelty, controlling help, and staying too long.', canonicalPath: '/themes/', body,
    jsonld: [crumbLD([['Home', '/'], ['Themes', '/themes/']])] }));
  urls.push(['/themes/', latestDate]);

  for (const t of themes) {
    const root2 = rel(2); const list = articles.filter((a) => a.theme === t.slug);
    const b = `<section class="page-head"><div class="wrap"><p class="eyebrow"><a href="${root2}themes/">Themes</a></p><h1>${esc(t.name)}</h1><p class="lede">${esc(t.short)}</p><p class="intro">${esc(t.intro)}</p></div></section>
<section class="wrap" aria-labelledby="pages-h"><h2 id="pages-h">Pages on this shelf</h2>
${list.length ? `<div class="grid">${list.map((a) => card(a, root2)).join('')}</div>` : '<p class="soon">Nothing on this shelf yet. The first page is being written. Join the list below and we’ll tell you when it’s up.</p>'}
<h2>Questions we’re working on</h2><ul class="plain">${t.next.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>
<p class="fine">Related book in development: <strong>${esc(t.book)}</strong> (working title).</p>
</section>
${signupBlock(root2)}`;
    write(`themes/${t.slug}/index.html`, layout({ depth: 2, title: `${t.name}: ${t.short}`.replace(/\.$/, ''), description: `${t.intro}`.slice(0, 160), canonicalPath: `/themes/${t.slug}/`, body: b, noindex: list.length === 0,
      jsonld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: t.name, description: t.intro, url: `${SITE}/themes/${t.slug}/`, isPartOf: { '@type': 'WebSite', name: cfg.siteName, url: SITE + '/' } }, crumbLD([['Home', '/'], ['Themes', '/themes/'], [t.name, `/themes/${t.slug}/`]])] }));
    if (list.length) urls.push([`/themes/${t.slug}/`, list[0].date]);
  }
}

// ---------- articles ----------
for (const a of articles) {
  const root = rel(2); const t = themeBySlug[a.theme];
  const more = articles.filter((x) => x.slug !== a.slug).sort((x, y) => (y.theme === a.theme) - (x.theme === a.theme) || y.date.localeCompare(x.date)).slice(0, 3);
  const body = `<article class="article" itemscope itemtype="https://schema.org/Article">
  <header class="article-head"><div class="wrap narrow">
    <p class="eyebrow"><a href="${root}themes/${t.slug}/">${esc(t.name)}</a></p>
    <h1 itemprop="headline">${esc(a.title)}</h1>
    ${a.dek ? `<p class="lede">${esc(a.dek)}</p>` : ''}
    <p class="meta"><time datetime="${a.date}" itemprop="datePublished">${fmtDate(a.date)}</time> · ${a.minutes} min read · by The Maybe Series</p>
  </div></header>
  <div class="wrap narrow prose" itemprop="articleBody">
${a.html}
  </div>
</article>
<aside class="wrap narrow next" aria-labelledby="more-h">${more.length ? `<h2 id="more-h">Keep going</h2><div class="grid one">${more.map((m) => card(m, root)).join('')}</div>` : ''}
<p class="fine">Part of the <a href="${root}themes/${t.slug}/">${esc(t.name)}</a> shelf. <a href="${root}about/">About the series and its one rule</a>.</p></aside>
${signupBlock(root)}`;
  write(`articles/${a.slug}/index.html`, layout({ depth: 2, title: a.title, description: a.description, canonicalPath: articleUrl(a), type: 'article', body,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: a.date, dateModified: a.date, inLanguage: 'en-US', url: SITE + articleUrl(a), mainEntityOfPage: SITE + articleUrl(a), articleSection: t.name, wordCount: a.words, ...(cfg.ogImage ? { image: SITE + OG_IMAGE } : {}), author: { '@type': 'Organization', name: cfg.siteName, url: SITE + '/' }, publisher: { '@type': 'Organization', name: cfg.siteName, url: SITE + '/', parentOrganization: { '@type': 'Organization', name: cfg.publisher } } },
      crumbLD([['Home', '/'], ['Library', '/library/'], [a.title, articleUrl(a)]])] }));
  urls.push([articleUrl(a), a.date]);
}

// ---------- books ----------
{
  const root = rel(1);
  const lineup = [
    ['Maybe You’re the A$$hole', 'A Field Guide to Your Own Blind Spots', 'How does your behavior affect others differently from how you explain it to yourself?', 'Awareness of blind spots; responsibility without self-condemnation.'],
    ['Maybe You Deserve Better', '', 'What have you learned to tolerate that you should reconsider?', 'Higher standards and healthier boundaries, without entitlement.'],
    ['Maybe Enough Is Enough', '', 'What would make your pursuit of more complete?', 'A personal definition of enough, and permission to enjoy what you’ve built.'],
    ['Maybe You Should Quit', '', 'Are you honoring a commitment or defending a decision that no longer works?', 'Permission to stop intelligently, not reflexively.'],
    ['Maybe Nobody Cares', '', 'How much of your life is organized around an audience you’ve imagined?', 'Freedom from unnecessary performance and approval-seeking.'],
    ['Maybe That’s the Point', '', 'What are you expecting achievement to resolve that achievement cannot settle?', 'More deliberate purpose and significance.'],
    ['Maybe You Deserved That', '', 'How do you distribute blame, credit, consequences, and worth?', 'A fairer understanding of responsibility and accomplishment.']
  ];
  const book1Cover = `<figure class="book-cover">
      <picture>
        <source type="image/webp" srcset="${root}assets/covers/maybe-youre-the-asshole.webp">
        <img src="${root}assets/covers/maybe-youre-the-asshole.jpg" width="800" height="1067" alt="Cover of Maybe You’re the A$$hole: A Field Guide to Your Own Blind Spots, a Maybe Series book credited to Honestly, Maybe">
      </picture>
    </figure>`;
  const body = `<section class="page-head"><div class="wrap"><p class="eyebrow">Books</p><h1>The lineup, in development</h1><p class="lede">Short books, roughly 100 pages or fewer, each built around one substantial question. These are <strong>working titles</strong>. Nothing here is final, and the order isn’t settled.</p></div></section>
<section class="wrap"><ol class="lineup">${lineup.map(([t, s, q, b], i) => `<li${i === 0 ? ' class="lead"' : ''}>${i === 0 ? `<div class="book-lead">${book1Cover}<div class="book-lead-copy">` : ''}<h2>${esc(t)}</h2>${s ? `<p class="sub">${esc(s)}</p>` : ''}<p><strong>The question:</strong> ${esc(q)}</p><p><strong>What you get:</strong> ${esc(b)}</p>${i === 0 ? '<p class="fine">Front-runner for Book 1: a candidate, not a final decision.</p></div></div>' : ''}</li>`).join('')}</ol>
<p>Two books pull against each other on purpose. <em>Maybe You’re the A$$hole</em> says: stop giving away all your responsibility. <em>Maybe You Deserve Better</em> says: stop taking responsibility for everything. Together they ask the series’ unifying question: <strong>what is mine to change, and what is not mine to carry?</strong></p></section>
${signupBlock(root)}`;
  write('books/index.html', layout({ depth: 1, title: 'The Books (in development)', description: 'The Maybe Series lineup of short books in development, starting with Maybe You’re the A$$hole: A Field Guide to Your Own Blind Spots. Working titles, not final.', canonicalPath: '/books/', body,
    jsonld: [crumbLD([['Home', '/'], ['Books', '/books/']])] }));
  urls.push(['/books/', latestDate]);
}

// ---------- about ----------
{
  const root = rel(1);
  const body = `<section class="page-head"><div class="wrap"><p class="eyebrow">About</p><h1>Short books for questioning the story you tell yourself</h1><p class="lede">${esc(cfg.tagline)}</p></div></section>
<div class="wrap narrow prose">
<h2>What “Maybe” does</h2>
<p>“Maybe” is a small word with a lot of room in it. It challenges without delivering a verdict. It asks instead of declaring, which leaves enough space to think instead of defend.</p>
<p>Each book takes one belief that probably served you well and asks whether it still deserves a seat at the table:</p>
<ul><li>Dependable, until it becomes saying yes to everything.</li><li>Ambitious, until it becomes never having enough.</li><li>Persistent, until it becomes refusing to leave a bad situation.</li><li>Independent, until it becomes refusing help.</li><li>Honest, until the truth becomes an excuse for cruelty.</li><li>Helpful, until it becomes controlling other people.</li></ul>
<p>The question isn’t always “What’s wrong with you?” Sometimes it’s: <em>what are you still doing that no longer makes sense?</em></p>
<h2 id="the-editorial-rule">The editorial rule</h2>
<blockquote><p><strong>The title gets to be rude. The writing has to be fair.</strong></p></blockquote>
<p>That means we challenge behaviors and beliefs, not anyone’s basic worth. We’re funny through recognition, not by humiliating somebody. We’d rather be confident in the observation than loud about it. And every piece has to leave room for the times the provocative title <em>isn’t</em> true.</p>
<h2>The promise</h2>
<p><strong>Become more honest so you can become more free.</strong> The reader journey is recognition, discomfort, reflection, choice, and then a bit more freedom. Accountability is part of the journey, not the destination.</p>
<h2>Who it’s for</h2>
<p>Capable adults who have built careers, businesses, families, and responsibilities, and who are beginning to question the terms of the deal. Entrepreneurs and executives may see themselves first, but so might parents, teachers, professionals, and retirees.</p>
<h2>Who’s behind it</h2>
<p>The Maybe Series is published by ${esc(cfg.publisher)}. It’s early: the first book is in development, and the pages here are drafts of the thinking in public. If a page lands wrong, that’s useful information.</p>
</div>
${signupBlock(root)}`;
  write('about/index.html', layout({ depth: 1, title: 'About the series and its one rule', description: 'The Maybe Series: short books about the beliefs that helped us get here and whether they deserve to come with us. The one rule: the title gets to be rude, the writing has to be fair.', canonicalPath: '/about/', body,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About The Maybe Series', url: SITE + '/about/', isPartOf: { '@type': 'WebSite', name: cfg.siteName, url: SITE + '/' } }, crumbLD([['Home', '/'], ['About', '/about/']])] }));
  urls.push(['/about/', latestDate]);
}

// ---------- thanks (post-signup landing; Kit redirects here only after Bryan sets it in form settings) ----------
{
  const root = rel(1);
  const body = `<section class="page-head"><div class="wrap narrow">
    <p class="eyebrow">The list</p>
    <h1>Check your email.</h1>
    <p class="lede">If you just joined the list, look for a confirmation note from us and click the link in it. That’s how we know the address is really yours.</p>
    <p>No spam. Unsubscribe anytime. In the meantime, the <a href="${root}">home page</a> and the <a href="${root}library/">library</a> are here.</p>
  </div></section>`;
  write('thanks/index.html', layout({
    depth: 1, title: 'Check your email',
    description: 'Thanks for joining The Maybe Series list. Check your email and click the confirmation link to finish signing up.',
    canonicalPath: '/thanks/', body, noindex: true
  }));
}

// ---------- 404 ----------
write('404.html', layout({ rootOverride: SITE + '/', depth: 0, title: 'Page not found', description: 'That page doesn’t exist. Maybe it never did.', canonicalPath: '/404.html', noindex: true,
  body: `<section class="page-head"><div class="wrap"><p class="eyebrow">404</p><h1>Maybe that page doesn’t exist.</h1><p class="lede">Maybe the link is old. Maybe we moved it. Either way, <a href="${SITE}/">the home page</a> and <a href="${SITE}/library/">the library</a> are real.</p></div></section>`,
  // 404 may be served from any path, so it uses absolute URLs (rootOverride) instead of relative ones
}));

// ---------- sitemap, robots, feed, cname ----------
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([p, d]) => `  <url><loc>${SITE}${p}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n<title>${esc(cfg.siteName)}</title><link>${SITE}/</link><description>${esc(cfg.description)}</description><language>en-us</language><atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>\n${articles.slice(0, 20).map((a) => `<item><title>${esc(a.title)}</title><link>${SITE}${articleUrl(a)}</link><guid>${SITE}${articleUrl(a)}</guid><pubDate>${new Date(a.date + 'T12:00:00Z').toUTCString()}</pubDate><description>${esc(a.description)}</description></item>`).join('\n')}\n</channel></rss>\n`);
if (cfg.emitCnameFile) write('CNAME', cfg.cnameValue); // no trailing newline: byte-identical to the file GitHub created
write('.nojekyll', '');
console.log(`Built ${articles.length} article(s), ${themes.length} themes, ${urls.length} sitemap URLs -> ${path.relative(process.cwd(), OUT) || OUT}`);
