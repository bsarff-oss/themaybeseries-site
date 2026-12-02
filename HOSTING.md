# Hosting, DNS and email: findings and decisions (as of 2026-12-02)

## Domain facts (RDAP/DNS lookups, read-only)
- **Registrar:** Porkbun LLC (IANA 1861). Registered 2026-11-04, expires 2027-11-04. Status: client delete/transfer prohibited (normal locks). DNSSEC off.
- **DNS host:** Porkbun nameservers: `curitiba.ns.porkbun.com`, `fortaleza.ns.porkbun.com`, `maceio.ns.porkbun.com`, `salvador.ns.porkbun.com`.
- **Current records:** apex `A` → 207.207.210.50, .36, .23 (Porkbun parking page). `www` CNAME → `uixie.porkbun.com` (parking). `MX` 10 `fwd1.porkbun.com`, 20 `fwd2.porkbun.com` (Porkbun email forwarding). `TXT` `v=spf1 include:_spf.porkbun.com ~all`. No AAAA, no CAA.

## Hosting comparison (free, static, this case)
| | GitHub Pages | Cloudflare Pages | Netlify |
|---|---|---|---|
| New signup needed? | **No** (bsarff-oss already authenticated on the connector) | Yes (Cloudflare account) | Yes |
| Apex domain with Porkbun DNS | Yes, 4 A records (+ www CNAME) | Only if nameservers move to Cloudflare | Yes (A / ALIAS) |
| Static traffic | Soft limits (~100 GB/mo bandwidth, 1 GB site); plenty for a text site | Unlimited static requests on free | Credit-based plan limits |
| HTTPS | Free, automatic (Let's Encrypt) | Free | Free |
| Private repo | Needs paid plan (public repo is free) | Free | Free |
| Fit | **Best for v1: zero new accounts, simplest** | Best long-term for traffic/analytics; migrate later if wanted | Fine, no advantage here |

**Recommendation: GitHub Pages now** (public repo `bsarff-oss/themaybeseries-site`, deploy from `main` `/docs`). Because the site is pre-built static files with relative links, moving to Cloudflare Pages later is a 10-minute change if traffic or analytics needs grow.
Cloudflare docs confirm an apex custom domain requires adding the domain as a Cloudflare zone (nameserver change); that's the main reason not to start there.

## What Bryan must do (only he can)
1. **GitHub → repo `themaybeseries-site` → Settings → Pages:** Source = "Deploy from a branch", Branch = `main`, Folder = `/docs`. (If this was already enabled by Mogul, skip.)
2. **Same page → Custom domain:** enter `themaybeseries.com`, Save. Tick "Enforce HTTPS" once it's available (can take up to a day after DNS).
3. **Porkbun → Domain Management → DNS Records** (this is the only registrar-side change; Mogul has not touched anything there). **Delete** the existing parking records for the apex (A/ALIAS to 207.207.210.x) and `www` (CNAME to `uixie.porkbun.com`). **Keep** the MX and SPF TXT records (email forwarding). Then add:
   | Type | Host | Answer |
   |---|---|---|
   | A | (blank / @) | 185.199.108.153 |
   | A | (blank / @) | 185.199.109.153 |
   | A | (blank / @) | 185.199.110.153 |
   | A | (blank / @) | 185.199.111.153 |
   | AAAA | (blank / @) | 2606:50c0:8000::153 |
   | AAAA | (blank / @) | 2606:50c0:8001::153 |
   | AAAA | (blank / @) | 2606:50c0:8002::153 |
   | AAAA | (blank / @) | 2606:50c0:8003::153 |
   | CNAME | www | bsarff-oss.github.io |
   TTL default (600) is fine. GitHub then redirects `www` ↔ apex automatically. Source: GitHub Docs, "Managing a custom domain for your GitHub Pages site".
4. Optional hardening: GitHub account Settings → Pages → "Add a domain" → verify `themaybeseries.com` with the TXT record GitHub gives you (stops others claiming the domain).
5. After step 2–3 propagate, tell Mogul to set `"emitCnameFile": true` in `site.config.json` and redeploy (so the custom domain survives redeploys).
Until then, the site is live at the preview URL `https://bsarff-oss.github.io/themaybeseries-site/`. **Don't** set the custom domain before DNS is ready, or the preview will redirect to the parked domain.

## Email signup: choice Bryan must make (nothing signed up for)
The form is built and dormant (`site.config.json` → `signup.action` empty; the public pages say "The email list opens soon"). Pick one free provider, create the account himself (or approve Mogul doing it), and give Mogul the form action URL or ID:
- **Kit (recommended):** Free plan up to 10,000 subscribers, unlimited forms and broadcasts; paid needed for sequences/automations. Form action pattern `https://app.kit.com/forms/<FORM_ID>/subscriptions`, field `email_address`. Verify against Kit's current embed code when wiring.
- **Buttondown:** free up to 100 subscribers, markdown-native, simplest plain HTML form: `https://buttondown.com/api/emails/embed-subscribe/<username>`, field `email`, hidden `embed=1`. Paid beyond 100.
- **MailerLite:** free up to 250 subscribers / 2,500 emails per month (cut in June 2026); its embedded forms normally use JavaScript.
Prices checked 2026-12-02 on each vendor's pricing page; confirm at signup. Whichever is chosen also needs a physical mailing address for CAN-SPAM footer (all three require it).
