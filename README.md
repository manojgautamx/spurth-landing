# spurth-landing

Spurth's public marketing page: the "coming soon" site served at **https://spurth.com**.

Ten sections, in order: hero, a category strip, Go With, Nearby, Chat, Host, a photo wall, Questions,
a closing sign-up, and the footer. The product is not live, so every "Get early access" button leads to
the email sign-up in the closing section. There is no log in, no explore or create button, and no
account anywhere on the page.

## How the page is built

The page is a design (1440 px wide on desktop, 390 px on phones) turned into a site, not hand-laid-out
React.

- `scripts/extract-design-art.js` reads the design's section SVGs and writes `src/design/`: the section
  backgrounds, every piece of artwork as inline SVG with its box, and every piece of text, button, chip,
  question, tile and form with its position, font, size and colour. It also saves the wall photos to
  `src/assets/wall/` (`<name>.jpg` for desktop, `<name>-m.jpg` for phones: each design crops its own
  copy). The files there are currently replaced by crops of the photos in `Original Photos Enhanced`
  (eight photos for nine tiles; the dinner photo is cropped twice), saved at 2x the tile size under the
  design's tile names, so re-running the extractor would overwrite them. `src/design/*` is generated: do not edit it by hand. To pull in a new version of the design,
  download its section SVGs into a folder and run `node scripts/extract-design-art.js <folder>`
  (needs `puppeteer`, already a dev dependency).
- `scripts/extract-friends.js <characterssvg.svg>` cuts the two groups of friends in the Closing section
  out of the character sheet into `src/design/friends.js` (symbols, loaded with the late artwork) and
  `friendsBox.js` (sizes). They are drawn with flat outer and bottom edges, so the page anchors them to
  the window's bottom corners (`Friends` in `LandingPage.js`) instead of the centred stage; the design
  extractor skips them.
- `src/parts.js` turns that data into DOM. Everything that is text or a control is real HTML: headings,
  links, buttons, a form, an accordion. Only the drawings are SVG. Text is placed by its first baseline,
  so it lands where the design has it.
- `src/LandingPage.js` orders the sections, says how each piece of art moves, and draws each section at
  the design's width inside a scaled "stage" (desktop design from 1000 px up, phone design below, never
  scaled below 0.8x or above 1.5x on desktop / 1.3x on phones). Sections overlap at their curved joins
  by the design's own offsets.
- Long SVG paths are shared in a sprite (`src/design/sprite.js`). The flying hero and the groups of
  friends (Host and Closing) are in `src/design/spriteLate.js`, its own chunk, loaded when the visitor
  is within a couple of screens of Host or once the browser is idle (`require.ensure`: Babel compiles
  modules to CommonJS and would fold a dynamic `import()` back into the main bundle).

## Motion

All scroll motion goes through one system, `src/motion.js`: a single scroll position drives a depth tier
per piece of art. Depth is signed: a positive tier runs ahead of the page (looks nearer), a negative one
trails it (looks further away), so the layers slide past each other.

| Tier | Depth | Used for |
| --- | --- | --- |
| far | -0.5 | the blobs and lines in every section's background (capped at 40 px), speed lines |
| back | -0.2 | the hero's connecting lines; the Nearby rings sit at -0.15 and swell 5% as the section passes |
| mid | 0.4 | faces and labels (individual faces use 0.2 to 0.8, so they pass each other) |
| near | 0.85 | phones and cards (the Go With request card runs at 1.0) |

A piece moves up to `depth x 220 px` (`x 90 px` on phones) either side of where it is drawn, and sits
exactly where the design has it when its section is centred in the window. Many pieces also drift
sideways (`driftX`): they arrive displaced towards the middle of the page and fan out towards their own
side as the section leaves. The Wall's four columns run in different directions (0.65, -0.3, 0.45, -0.45).
Only `transform` and `opacity` change. Text never moves. Pieces pop or rise in as their section arrives, over
0.6 of a window of scroll. The hero has a load
sequence (faces pop in one by one then drift, the phone rises and tilts 3 degrees back to upright),
faces lean a few pixels towards the mouse (desktop, mouse only), and the category strip loops
continuously, nudges with the scroll, and pauses under a mouse.

**Nearby radar.** The design's one radar drawing is cut into layers in `radarLayers` (`LandingPage.js`):
the rings, spokes and centre head stay together, with three cyan pulse rings that expand from the centre
head to the outer ring every 1.8 s and fade out on the way (`.pulse` in `src/index.html`: CSS only, a
5.4 s loop); each of the four outer heads is its own layer with its own speed. They stay within a few
dozen px of the rings, so the spokes always end under a head.

Heads outside the hero (Go With, Chat, Wall, Questions, the flying hero) float a few pixels and sway a degree or two
out of step with each other (`idle` in `src/parts.js`), lean towards a mouse like the hero's, and the closing
groups swell a hair from their outer bottom corner. The Wall photos fly in from alternating sides, turning to
their tilt, tied to the scroll (`enter: 'fly'` in `src/motion.js`).

Three more effects reach inside the artwork, in `src/effects.js` (one scroll listener, writes straight to
a few elements, no layout reads):

- **Far backgrounds.** The extractor tags each background shape (`data-far`). The page moves it at the
  far depth, which trails the page, by at most 40 design px (24 on phones): the overlaps and curved joins
  with the sections either side are at least 50 px deep, so they hide the edge it would uncover.
- **Curve flex** (desktop only). Each section's curved top edge is a clip path; its wave is scaled
  vertically about its own centre line, up to 10 px at the peak: flatter as the join comes in, the
  design's curve when the section is centred, deeper as it leaves.
- **Phone-screen steps.** The extractor groups the shapes of the Go With and Chat phone screens into
  `<g class="step">` cards and messages (`stepsFor` in `scripts/extract-design-art.js`: shapes whose
  vertical extents are within 9 px of each other belong together; the header and Chat's message box
  never move). On a desktop they are scrubbed, so scrolling back up takes them back out: Go With's
  inside the pins of Go With and Chat. On a phone (or a desktop
  window too tall to pin) they play once, in order, as the phone comes into view (`.step` in
  `src/index.html`).

**Pins** (desktop, `LandingPage.js`). Four sections hold still for a short stretch while their own motion plays:
Go With (0.55 of a window of scrolling: the cards arrive), Nearby (0.4: the radar pings, the labels pop), Chat
(0.5: the messages arrive) and Host (0.35: the plane flies in). Between them the page scrolls freely, so the
rhythm is arrive, hold, release. A pinned section's frame is `position: sticky` inside a track that much
taller; the track pushes everything below it down. The frame comes to rest as the section is centred, holds,
then moves on; its depth motion is frozen while it holds (`crossStops` in `src/motion.js`). Windows more than
1.25x or less than 0.65x a section's height leave that section unpinned. Phones are never pinned: their
entrances play over a longer stretch of scroll instead.

`prefers-reduced-motion: reduce` turns all of it off: no scroll motion, no pin, no loops, nothing
animates in, and every card and message is simply there.

## Email sign-up

`src/config.js`. The site is static, so the form posts to [FormSubmit](https://formsubmit.co) (a free
form-to-email service). Each sign-up lands in `WAITLIST_INBOX` as an email reading "I want to be beta
tester", with the visitor's address as the reply-to. One-time setup: the first sign-up makes FormSubmit
email a confirmation link to that inbox; click it once and every later sign-up is delivered. (It then
offers a random alias for the address; use it in `WAITLIST_ENDPOINT` to keep the address out of the page.)
FormSubmit is listed in `public/privacy.html`. With `WAITLIST_ENDPOINT` empty the form falls back to
opening the visitor's mail app addressed to `CONTACT_EMAIL`.

## Fonts

Gabarito 800 for headlines and the category strip (`Fonts.display` in `src/theme/fonts.js`), Manrope
(200 to 800, one variable file) for everything else. Both are Google Fonts (SIL Open Font License), the
latin subset, downloaded once and served from this site so visitors' browsers never contact Google. They
are registered in `src/fonts.js` and preloaded in `src/index.html`. To refresh one, fetch
`https://fonts.googleapis.com/css2?family=Gabarito:wght@800` or
`https://fonts.googleapis.com/css2?family=Manrope:wght@400..800` with a browser user agent and download
the `latin` woff2 it lists.

## The prerender

`npm run build:full` runs `scripts/prerender-landing.js`, which loads the built page in headless
Chromium and bakes its text (headings, copy, links, the six questions) into `web-build/index.html`, plus
a `FAQPage` JSON-LD block read from the questions in the DOM. The artwork is left out of the snapshot,
and the snapshot is hidden (`#root[data-prerendered]`) until the page mounts, so it only serves
crawlers.

The product (app, login, feed, chat, backend) lives in the main Spurth repos and
is **not** deployed from here.

## What's served

| Path | Source |
| --- | --- |
| `/` | the landing page (`src/LandingPage.js`), prerendered for crawlers |
| `/privacy/`, `/terms/`, `/delete-account/` | `public/*.html`: Play Console links to these, keep them up |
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

Point the call-to-action buttons at the app's real sign-up (`BUTTON_TARGET` and `jump('signup')` in
`src/LandingPage.js`) or point spurth.com at the full web app again (the main repo's deploy workflow is
manual-only until then).
