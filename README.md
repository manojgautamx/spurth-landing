# spurth-landing

Spurth's public marketing page — the "coming soon" site served at **https://spurth.com**.

It keeps the full animated design: a hero with the floating heads, seven category cards, three
parallax photo steps, a "Don't go alone" section (two simple cards showing the Go With idea), the
scroll-linked statement banner, a map of central Kathmandu, the flying character, a short FAQ and a
closing box. There is no Log in / Sign Up, no Explore or Create button, no blog, no testimonials,
and no API calls. "Coming soon" is said in plain type (the hero's third line and the closing box);
there is no button or badge for it, and the nav doesn't carry it.

## Fonts

Big headlines (the hero, section titles, the statement banner and the closing line) are set in
Syne at weight 800 (`Fonts.display` in `src/theme/fonts.js`). Item titles, body text and the nav are
Manrope. Syne is the Google Fonts variable font (weights 400 to 800, SIL Open Font License),
downloaded once and served from this site as `src/assets/fonts/Syne-latin.woff2` (the latin subset),
so visitors' browsers never contact Google. Both families are registered in `src/fonts.js`, and
`src/index.html` preloads the Syne file so the hero doesn't flash in a fallback face. To refresh it,
fetch `https://fonts.googleapis.com/css2?family=Syne:wght@400..800&display=swap` with a browser
user agent and download the `latin` woff2 it lists.

## The Go With section

`src/GoWithCards.js` draws two small illustrations of the idea: the card you fill in when you reshare
an activity (how many people, where to meet), and the list where others find you and join. They are
deliberately plain: the app's Go With screens are still a draft, so these are not copies of them, and
the page says "Illustration. The final screens may look different." They aren't interactive and are
hidden from assistive tech. The names and event details are sample content. Keep them simple: no
phone frame, no glow, no gradients.

## The Kathmandu map

The "Something is happening near you" map is real: central Kathmandu's streets, rivers, parks and the
Tribhuvan airport runway, drawn as SVG. Activities are placed by real latitude/longitude (see
`NEARBY` in `src/LandingPage.js`; the coordinates were checked against the same map data), and the
page shows the required "© OpenStreetMap contributors" credit linking to
https://www.openstreetmap.org/copyright. The data is OpenStreetMap's, under the ODbL.

The styling is meant to stay plain: neutral greys for streets that step up with road size (the `MAP`
palette in `src/LandingPage.js`), one muted blue for the rivers, a white dot per activity, and type
with a dark halo instead of boxes. No brand purple, glow, pulse or "you are here" circle.

- `scripts/build-kathmandu-map.js` produces `src/kathmanduMapMeta.js` (tiny projection constants) and
  `src/kathmanduMapPaths.js` (about 160 KB of street paths). Both are committed, so the site build
  never touches the network. The script reads OpenFreeMap vector tiles (no API key) and downloads the
  ~35 tiles it needs once into your temp folder. To refresh the map or change the area:
  `npm install --no-save @mapbox/vector-tile pbf` then `node scripts/build-kathmandu-map.js`.
- `src/kathmanduMap.js` turns lat/lon into positions and defines the two crops (wide, and phones).
- The street paths load as their own chunk (`require.ensure`, because Babel compiles modules to
  CommonJS and would fold a dynamic `import()` back into the main bundle), only once the visitor
  scrolls near the map. They are not in `bundle.js` or the prerendered HTML.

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
