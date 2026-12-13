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
| anything else (old app links like `/login`, `/event/17`) | falls back to `/` |

## Develop

```
npm install
npm run dev          # http://localhost:3000
npm run build        # webpack bundle + assembles web-build/
npm run build:full   # ... plus the crawler prerender
```

## Deploy

Pushing to `main` runs `.github/workflows/deploy-azure-swa.yml`, which builds and
publishes `web-build/` to the Azure Static Web App behind spurth.com. It needs one
repo secret, `AZURE_STATIC_WEB_APPS_API_TOKEN` (the Static Web App's deployment token).

## When the platform is ready

Put the real buttons back (see the main repo's `src/screens/LandingScreen.js`, which
this page was copied from) or point spurth.com at the full web app again.
