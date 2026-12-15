// Cuts the two groups of friends in the Closing section ("Friends left" and "Friends right")
// out of the character sheet (characterssvg.svg: every illustration in one file) and writes
// them as symbols the page can draw anywhere:
//
//   node scripts/extract-friends.js <path to characterssvg.svg>
//
//   src/design/friends.js     the symbols (one hidden <svg>, loaded with the late artwork)
//   src/design/friendsBox.js  each symbol's size in the sheet's own units
//
// Each group is drawn with a flat edge on the outside and along the bottom (the sheet clips
// them there), so the page anchors them to the window's corner instead of placing them inside
// the centred stage: that is what keeps the flat edges on the window's edge at every size.
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const SRC = process.argv[2];
if (!SRC) { console.error('usage: node scripts/extract-friends.js <characterssvg.svg>'); process.exit(1); }
const OUT = path.resolve(__dirname, '..', 'src', 'design');

function inPage() {
  // the one object that holds both groups, clipped together
  const holder = [...document.getElementById('OBJECTS').children].find((c) => c.tagName === 'g' && c.querySelector('clipPath') && c.querySelectorAll('path.st52').length >= 1 && c.getBBox().width > 1500);
  const rect = holder.querySelector('defs rect');
  const clip = { x0: +rect.getAttribute('x'), y0: +rect.getAttribute('y'), x1: +rect.getAttribute('x') + +rect.getAttribute('width'), y1: +rect.getAttribute('y') + +rect.getAttribute('height') };
  const inner = [...holder.children].find((c) => c.tagName === 'g' && c.children.length > 3);
  const kids = [...inner.children];
  // Which pieces belong to which group: by where they sit (the sheet puts the left group
  // before x = 400 and the right one after).
  const mid = (clip.x0 + clip.x1) / 2;
  const side = (el) => { const b = el.getBBox(); return b.width === 0 && b.height === 0 ? 'skip' : b.x + b.width / 2 < mid ? 'left' : 'right'; };
  const parts = { left: [], right: [] };
  kids.forEach((k) => { const s = side(k); if (s !== 'skip') parts[s].push(k); });
  const num = (v) => v.replace(/-?\d+\.\d{3,}/g, (m) => String(+(+m).toFixed(2)));
  const out = {};
  for (const s of ['left', 'right']) {
    const els = parts[s];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity;
    els.forEach((el) => { const b = el.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); });
    // the flat sides are the clip's; the rest gets 3 units for stroke
    // (the left group's white fill starts 4 units inside the sheet's clip, which would leave a
    // sliver of cyan down the window's edge, so its flat edge is cut in by that much)
    const box = s === 'left'
      ? { x: clip.x0 + 4.5, y: y0 - 3, w: Math.min(x1 + 3, clip.x1) - clip.x0 - 4.5, h: clip.y1 - (y0 - 3) }
      : { x: Math.max(x0 - 3, clip.x0), y: y0 - 3, w: clip.x1 - Math.max(x0 - 3, clip.x0), h: clip.y1 - (y0 - 3) };
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    els.forEach((el) => {
      // the sheet colours shapes with classes (.st52 { fill: ... }): write the fill onto each
      // shape itself, on the live nodes (computed style needs them), then copy
      [el, ...el.querySelectorAll('*')].forEach((n) => {
        if (n.getAttribute('class')) { n.setAttribute('fill', getComputedStyle(n).fill); n.removeAttribute('class'); }
        ['d', 'points', 'transform'].forEach((a) => { if (n.hasAttribute(a)) n.setAttribute(a, num(n.getAttribute(a))); });
        n.removeAttribute('style');
      });
      g.appendChild(el.cloneNode(true));
    });
    out[s] = { box, html: g.innerHTML.replace(/\s+/g, ' ').replace(/> </g, '><'), clip };
  }
  return out;
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto('file:///' + path.resolve(SRC).replace(/\\/g, '/'));
  await new Promise((r) => setTimeout(r, 800));
  // inline the class fills before cloning: getComputedStyle needs the live node
  const data = await page.evaluate(inPage);
  await browser.close();

  const r2 = (n) => Math.round(n * 100) / 100;
  let symbols = '';
  const boxes = {};
  for (const s of ['left', 'right']) {
    const { box, html, clip } = data[s];
    const b = { x: r2(box.x), y: r2(box.y), w: r2(box.w), h: r2(box.h) };
    boxes[s] = { w: b.w, h: b.h };
    symbols += `<symbol id="friends-${s}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" overflow="hidden">`
      + `<clipPath id="friends-${s}-clip"><rect x="${r2(Math.max(b.x, clip.x0))}" y="${b.y}" width="${b.w}" height="${r2(clip.y1 - b.y)}"/></clipPath>`
      + `<g clip-path="url(#friends-${s}-clip)">${html}</g></symbol>`;
  }
  const sprite = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute"><defs>${symbols}</defs></svg>`;
  fs.writeFileSync(path.join(OUT, 'friends.js'), `// Generated by scripts/extract-friends.js. Do not edit.\nexport default ${JSON.stringify(sprite)};\n`);
  fs.writeFileSync(path.join(OUT, 'friendsBox.js'), `// Generated by scripts/extract-friends.js. Do not edit.\nexport default ${JSON.stringify(boxes)};\n`);
  console.log('friends.js', (sprite.length / 1024).toFixed(0), 'KB', JSON.stringify(boxes));
})();
