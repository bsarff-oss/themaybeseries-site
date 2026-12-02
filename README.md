# The Maybe Series: themaybeseries.com

Static site for The Maybe Series (published by Sunrise Consulting). Zero runtime JS, zero dependencies.

- `node build.mjs`: build `content/` into `docs/`
- `node tools/check.mjs`: validate the build
- `node tools/new-article.mjs "Title" theme`: scaffold an article
- `site.config.json`: site URL, email signup wiring, flags
- See `PUBLISHING.md` for the nightly publish procedure and `HOSTING.md` for hosting and DNS.
