# Publishing one new page (the nightly routine)

Site = tiny zero-dependency Node generator. Source lives in `content/`, output in `docs/` (GitHub Pages serves `main` branch, `/docs` folder). Needs Node 18+, nothing to `npm install`.

Repo: `bsarff-oss/themaybeseries-site` (public). Local working copy: `/workspace/mogul/site`.

## The 8 steps

1. **Pick the topic.** Take the next unpublished item from the topic backlog. One page per night, no more.
2. **Scaffold.** From `/workspace/mogul/site`:
   ```bash
   node tools/new-article.mjs "Your Title Here" <theme-slug>
   ```
   Theme slugs (see `content/themes.json`): `blind-spots`, `yes-to-everything`, `never-enough`, `doing-it-alone`, `honesty-with-steel-toes`, `helping-too-hard`, `staying-too-long`.
   This creates `content/articles/<slug>.md` with front matter.
3. **Write it** (replace every placeholder line). Front matter fields: `title`, `slug`, `theme`, `date` (YYYY-MM-DD, today in America/Chicago), `description` (110–160 characters, no hype), `dek` (1–2 sentences for cards). Body is Markdown: `##`/`###` headings, paragraphs, `-` and `1.` lists, `>` quotes, `**bold**`, `*italic*`, `[text](https://…)`.
4. **Voice check.** Plainspoken, self-aware, funny, direct, warm, occasionally confrontational, always fair. Rule: *The title gets to be rude. The writing has to be fair.* Challenge behavior, not worth. Include a "when this isn't you" note. End with one small, modest action. **Standalone articles.** New posts are standalone articles, not chapters or excerpts. Do not add a “from the book” intro, a “working title for a book in development” note, or a related-book line. Only the first article (`signs-you-might-be-creating-the-friction`) keeps its book framing.
5. **Facts and sources.** Every statistic, study, or quote needs a link to a source you actually opened, listed under `## Sources and notes`. No invented anecdotes, no made-up personal stories attributed to Bryan. Use "picture this" composites, labeled as such. If a claim can't be sourced, cut it. Book titles are *working titles*; don't present them as final.
6. **Build and check.**
   ```bash
   node build.mjs && node tools/check.mjs
   ```
   Must print `OK: N pages checked`. It fails on leftover placeholder text, broken internal links, and missing titles/descriptions/canonicals. A theme page leaves `noindex` automatically once it has a page.
7. **Commit locally.**
   ```bash
   git add -A && git commit -m "Publish: <title>"
   ```
8. **Deploy** (pick whichever is available):
   - **A. GitHub connector (works today, no `gh` login needed).** List the changed files with `tools/changed-files.sh`, then call `push_files` on `bsarff-oss/themaybeseries-site`, branch `main`, with the text content of every added/modified file (always: the new `content/articles/*.md`, plus the regenerated `docs/` files that changed: the article page, `docs/index.html`, `docs/library/index.html`, the theme page, `docs/themes/index.html`, `docs/sitemap.xml`, `docs/feed.xml`). Delete removed files with `delete_file`. Afterwards run `git tag -f deployed`. The connector's `push_files` / `create_or_update_file` tools accept text only (their `$file:` substitution also rejects binaries). To land an image, write it as base64 under `tools/binaries/` and let `.github/workflows/decode-binaries.yml` commit the decoded file; wait until that commit is on `main` before pushing HTML that references it.
   - **B. `git push`**, if `gh auth status` shows `bsarff-oss`: `git push origin main && git tag -f deployed`.
   
   GitHub Pages rebuilds in about a minute. Verify the live URL returns 200 and the new page appears in `/library/`, `/sitemap.xml` and `/feed.xml`.

## Notes

- Preview URL (before DNS): `https://bsarff-oss.github.io/themaybeseries-site/`. All internal links are relative, so it works there and on the custom domain.
- Canonicals, sitemap and Open Graph URLs always use `https://themaybeseries.com` (from `site.config.json`).
- **Analytics:** Every HTML page includes GoatCounter just before `</body>`, from the shared layout in `build.mjs`:
  `<script data-goatcounter="https://themaybeseries.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>`
  The same layout tags outbound links with `rel` containing `sponsored`, or with class `affiliate`, with `data-goatcounter-click` so GoatCounter records those as click events. Email signups: a `signup` event is sent on Kit form submit if the GoatCounter script has already loaded (it may miss a submit if the script is still loading). A pageview of `/thanks/` is the reliable confirmed-signup signal once the Kit form’s redirect is set to `https://themaybeseries.com/thanks/`. Stats: `https://themaybeseries.goatcounter.com`.
- **Email signup:** Kit form `10275390` is wired in `site.config.json` → `signup`. The site posts first name, last name, and email (no JavaScript) to `https://app.kit.com/forms/10275390/subscriptions`. Empty `action` would hide the form again. After a successful signup, Kit shows its own success page until the form’s Settings → General redirect is set to `https://themaybeseries.com/thanks/`.
- **OG / share image:** `assets/og.jpg` (1200×630, Book 1 cover on cream with the series name). Default `og:image` / `twitter:image` on every page when `ogImage` is `true`. Book 1 cover on `/books/`: `assets/covers/maybe-youre-the-asshole.{jpg,webp}` (800px wide).
- **Custom domain:** after Bryan sets DNS and the custom domain in GitHub Pages settings, set `"emitCnameFile": true` in `site.config.json`, rebuild, deploy.
- Never publish the same slug twice. Never edit published URLs. Stop and report if the build or check fails; don't publish a broken page.
- **Standalone articles:** new posts stand on their own. No “from the book” intro, no “working title for a book in development” note, and no related-book line. Only the first article (`signs-you-might-be-creating-the-friction`) keeps its book framing.
- Nightly runs should be quiet: only tell Bryan if something failed or needs him.
