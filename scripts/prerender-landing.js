// Bakes the actual rendered Landing page into web-build/index.html at
// build time, so a crawler's first fetch sees the real headline, category
// list and FAQ text instead of the empty <div id="root"></div> a
// client-only React bundle leaves for anyone who doesn't execute JS.
//
// This is prerendering, not a hand-written duplicate: it drives a real
// headless Chromium against the actual built app and captures whatever it
// renders, so the crawlable copy can never drift out of sync with what a
// visitor sees — a hand-copied summary of the landing page would.
//
// This repo has exactly one page to prerender, so there is no route list.
//
// Deliberately not `react-snap` or similar: this project has exactly one
// route to prerender, so a ~40-line script is less surface area than a
// dependency built for crawling a whole route tree.

const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const WEB_BUILD = path.resolve(__dirname, '..', 'web-build');
// Any free port works: the page makes no API calls, so there is no CORS
// allow-list to match (the main app's build needed exactly :3000 for that).
const PORT = 4173;

function serveStatic() {
  const mimeTypes = {
    '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf',
    '.woff': 'font/woff', '.woff2': 'font/woff2',
  };
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent(req.url.split('?')[0]);
    let filePath = path.join(WEB_BUILD, reqPath === '/' ? 'index.html' : reqPath);
    if (!filePath.startsWith(WEB_BUILD)) { res.writeHead(403); return res.end(); }
    fs.readFile(filePath, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(PORT, () => resolve(server)));
}

async function main() {
  const server = await serveStatic();
  const browser = await puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      // GitHub Actions runners give /dev/shm far less space than Chromium
      // expects by default, which crashes the browser on launch or mid-page
      // rather than failing with an obviously-related message. This is the
      // single most common reason Puppeteer works locally and dies in CI.
      '--disable-dev-shm-usage',
    ],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });

    // Only uncaught exceptions in the app's own JS are treated as fatal.
    // console 'error' messages are logged but never block the prerender —
    // that channel is also where Chromium reports things like a single
    // resource 404, which found the real bug the first time this ran in
    // CI: the pipeline generates favicon.png in a step that used to run
    // AFTER this one, so index.html's own <link rel="icon"> 404'd on every
    // single CI run even though the page's actual text content — the only
    // thing this script cares about — rendered completely correctly.
    // Reordered the workflow so that's no longer true, but a stray 404
    // (a slow third-party image, e.g.) genuinely shouldn't discard an
    // otherwise-good snapshot either.
    const fatalErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (e) => fatalErrors.push(String(e)));
    page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

    // 'load', not 'networkidle0': the headline check below is the real readiness
    // signal, and a slow image should not make this time out.
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load', timeout: 60000 });

    // The headline text is the simplest signal the app actually mounted —
    // simpler than depending on a specific DOM structure, since
    // react-native-web renders every Text/View as a plain <div>.
    await page.waitForFunction(
      () => document.body.innerText.includes('worth doing'),
      { timeout: 30000 }
    );

    // Pieces of artwork and labels pop in as the page scrolls (opacity/transform, not
    // display:none, so the text is in the DOM either way). The page scrolls inside its
    // own scroll view, not the document, so scroll that: it settles everything at its
    // final state, and the frozen snapshot doesn't show a page of half-faded pieces to a
    // visitor whose JS hasn't loaded yet.
    const scrollerHeight = await page.evaluate(() => {
      const main = document.querySelector('main');
      let el = main && main.parentElement;
      while (el && el !== document.body && el.scrollHeight <= el.clientHeight + 1) el = el.parentElement;
      window.__scroller = el && el !== document.body ? el : null;
      return window.__scroller ? window.__scroller.scrollHeight : 0;
    });
    for (let y = 0; y <= scrollerHeight; y += 400) {
      await page.evaluate((top) => { if (window.__scroller) window.__scroller.scrollTop = top; }, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    await page.evaluate(() => { if (window.__scroller) window.__scroller.scrollTop = 0; });
    await new Promise((r) => setTimeout(r, 300));

    // Only #root's own content — not documentElement.outerHTML. The app
    // mounts React Navigation, which overwrites document.title per route
    // (App.js's documentTitle.formatter) to "Spurth - Jump In. Connect.";
    // capturing the whole document would permanently bake that runtime
    // mutation over the hand-tuned SEO/OG <title> and description this
    // file already has, for every crawler including ones that never run
    // JS. Splicing only the rendered markup into the original, untouched
    // <head> avoids that entirely rather than fixing it meta-tag by
    // meta-tag.
    //
    // The page's drawn artwork is inline <svg> (several hundred KB of path data and the
    // shared sprite). Crawlers read headings, copy, links and questions, not drawings,
    // and the client re-creates the artwork on load, so the snapshot leaves it out.
    const rootHtml = await page.evaluate(() => {
      const root = document.getElementById('root').cloneNode(true);
      root.querySelectorAll('svg').forEach((svg) => svg.remove());
      return root.innerHTML;
    });

    // FAQPage JSON-LD, extracted from the live DOM rather than hand-copied, so it can't
    // drift from what's displayed. Each question is an accordion item (Faq in
    // src/parts.js) that keeps its answer mounted, only collapsed, so the text is in
    // the DOM in the default state. textContent, unlike innerText, still reads it.
    const faqs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('[data-faq-item]')).map((item) => {
        const q = item.querySelector('[data-faq-q]');
        const a = item.querySelector('[data-faq-a]');
        const question = q ? q.textContent.trim() : '';
        const answer = a ? a.textContent.trim() : '';
        return question && answer ? { q: question, a: answer } : null;
      }).filter(Boolean);
    });

    if (consoleErrors.length) {
      console.warn(`(non-fatal) console errors during prerender:\n${consoleErrors.join('\n')}`);
    }
    if (fatalErrors.length) {
      throw new Error(`Landing page threw while prerendering:\n${fatalErrors.join('\n')}`);
    }
    if (!rootHtml.includes('worth doing') || !rootHtml.includes('Is Spurth free to use')) {
      throw new Error('Prerendered HTML is missing expected landing copy — refusing to overwrite index.html with a broken snapshot.');
    }

    const indexPath = path.join(WEB_BUILD, 'index.html');
    const original = fs.readFileSync(indexPath, 'utf8');
    // The production build minifies index.html, which drops the quotes
    // (<div id=root></div>) — match either spelling.
    const marker = /<div id="?root"?><\/div>/;
    if (!marker.test(original)) {
      throw new Error(`Expected to find an empty <div id="root"></div> in web-build/index.html to fill in — the build output's shape may have changed.`);
    }
    // data-prerendered hides the snapshot (src/index.html) until the page mounts and
    // removes it (LandingPage.js). The snapshot is text positioned for a 1440 px window
    // with no artwork, so it is for crawlers, not for a person on a phone waiting for the
    // script to arrive.
    let merged = original.replace(marker, () => `<div id="root" data-prerendered>${rootHtml}</div>`);

    // No independent count to check the extraction against without
    // hand-copying FAQS (exactly what this avoids) — so the only real
    // failure signal is "found nothing at all," which just skips the
    // block rather than blocking the whole prerender over it.
    if (faqs.length > 0) {
      const faqJsonLd = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      }).replace(/</g, '\\u003c');
      const headMarker = '</head>';
      if (merged.includes(headMarker)) {
        merged = merged.replace(headMarker, `<script type="application/ld+json">${faqJsonLd}</script>\n  ${headMarker}`);
      } else {
        console.warn('(non-fatal) no </head> found — skipping FAQPage JSON-LD');
      }
    } else {
      console.warn('(non-fatal) could not extract any FAQ text from the rendered DOM — skipping FAQPage JSON-LD');
    }

    fs.writeFileSync(indexPath, merged);
    console.log('Prerendered Landing page into web-build/index.html (%d bytes added, %d FAQ entries)', rootHtml.length, faqs.length);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  // Deliberately exits 0, not 1: index.html is only overwritten after the
  // rendered content is validated (see the checks above), so a launch
  // crash or timeout here always leaves the plain, pre-prerender build
  // output in place — worse for crawlers than the prerendered version, but
  // exactly what shipped before this script existed. Blocking the entire
  // deploy (robots.txt, sitemap, App Links, the actual site) on a headless
  // Chromium quirk in this one CI environment would trade a bigger, more
  // urgent problem for a smaller one.
  console.error('Prerender failed — shipping the plain (non-prerendered) build instead:', err);
});
