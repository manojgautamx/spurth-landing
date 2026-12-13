# spurth-landing

Spurth's public marketing page — the "coming soon" site served at **https://spurth.com**.

It is the same landing page as the main app's web build, minus everything that
leads into the product: no Log in / Sign Up, no "Explore" or "Create" buttons,
no blog, and no API calls. Every call to action is a **Coming soon** badge.

The product (app, login, feed, chat, backend) lives in the main Spurth repos and
is **not** deployed from here.

## What's served

| Path | Source |
| --- | --- |
| `/` | the landing page (`src/LandingPage.js`), prerendered for crawlers |
| `/privacy/`, `/terms/`, `/delete-account/` | `public/*.html` — Play Console links to these, keep them up |
| `/.well-known/assetlinks.json` | Android App Links verification for the installed app |
| `/robots.txt`, `/sitemap.xml`, `/favicon.png`, `/og-image.png` | `public/` + `scripts/postbuild.js` |
| anything else (old app links like `/login`, `/event/17`) | shows the landing page (served as `404.html`) |

## Develop

```
npm install
npm run dev          # http://localhost:3000
npm run build        # webpack bundle + assembles web-build/
npm run build:full   # ... plus the crawler prerender
```

## Deploy

Hosted on **GitHub Pages**. Pushing to `main` runs `.github/workflows/deploy-pages.yml`, which
builds the site and publishes `web-build/`. Repo Settings -> Pages must be set to
"Source: GitHub Actions" with the custom domain `spurth.com`.

DNS (Cloudflare, **DNS only** / grey cloud so GitHub can issue the certificate):

| Type | Name | Value |
| --- | --- | --- |
| A | `spurth.com` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` |
| CNAME | `www` | `manojgautamx.github.io` |

It moved here from Azure Static Web Apps because the Azure subscription was disabled.
GitHub Pages has no rewrite rules, so the workflow publishes `index.html` as `404.html`:
old app links such as `/login` or `/event/17` show this page (with a 404 status).

## When the platform is ready

Put the real buttons back (see the main repo's `src/screens/LandingScreen.js`, which
this page was copied from) or point spurth.com at the full web app again (the main repo's
deploy workflow is manual-only until then).
