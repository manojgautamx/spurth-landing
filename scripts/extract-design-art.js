// Turns the section SVGs of the Spurth landing design (the "Spurth landing design"
// artifact: sections/NN-name.svg for desktop, phone-sections/NN-name.svg for phones)
// into the data the page renders from. Run it only when the design changes:
//
//   node scripts/extract-design-art.js <folder that holds sections/ and phone-sections/>
//
// What comes out (all generated, do not edit by hand):
//   src/design/sprite.js   one hidden <svg><defs> with every gradient, clip path and
//                          filter, plus each distinct piece of path data exactly once
//                          (the same ten faces are drawn dozens of times in the design)
//   src/design/desktop.js  per section: the background svg, and an ordered list of
//   src/design/phone.js    items: art (one svg per drawn piece, with its box), text
//                          (position, font, colour), buttons, chips, questions, tiles
//   src/assets/wall/*.jpg  the photos from the Wall section, saved from the design
//
// Text is not shipped as SVG: each text block becomes an item with its font and the
// exact top of its first line, so the page can render it as real text.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const puppeteer = require('puppeteer');

const SRC = process.argv[2];
if (!SRC) { console.error('usage: node scripts/extract-design-art.js <design folder>'); process.exit(1); }
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'src', 'design');
const WALL = path.join(ROOT, 'src', 'assets', 'wall');
const FONTS = path.join(ROOT, 'src', 'assets', 'fonts');

const SECTIONS = ['hero', 'category-strip', 'go-with', 'nearby', 'chat', 'host', 'wall', 'questions', 'closing', 'footer'];
const file = (variant, i) => path.join(SRC, variant === 'desktop' ? 'sections' : 'phone-sections', `${String(i + 1).padStart(2, '0')}-${SECTIONS[i]}.svg`);

// Runs inside the page, with the section svg already laid out at 1:1.
function inPage() {
  const svg = document.querySelector('svg');
  const W = +svg.getAttribute('width');
  const H = +svg.getAttribute('height');
  const num = (v, d = 0) => (v == null || v === '' ? d : parseFloat(v));
  const clean = (n) => Math.round(n * 100) / 100;

  const textItem = (t) => {
    const spans = [...t.querySelectorAll('tspan')];
    const nodes = spans.length ? spans : [t];
    const lines = nodes.map((s) => ({ t: s.textContent, x: num(s.getAttribute('x', 0)), y: num(s.getAttribute('y')), len: s.getComputedTextLength() }));
    const anchor = t.getAttribute('text-anchor') || (spans[0] && spans[0].getAttribute('text-anchor')) || 'start';
    return {
      k: 'text',
      family: t.getAttribute('font-family'),
      size: num(t.getAttribute('font-size')),
      weight: num(t.getAttribute('font-weight'), 400),
      ls: t.getAttribute('letter-spacing') || '0em',
      fill: t.getAttribute('fill') || '#000',
      fillOpacity: t.getAttribute('fill-opacity'),
      anchor,
      lines: lines.map((l) => ({ t: l.t, x: clean(l.x), y: clean(l.y), len: clean(l.len) })),
    };
  };
  const rectItem = (r) => ({
    x: num(r.getAttribute('x')), y: num(r.getAttribute('y')), w: num(r.getAttribute('width')), h: num(r.getAttribute('height')),
    rx: num(r.getAttribute('rx')), fill: r.getAttribute('fill'), stroke: r.getAttribute('stroke'),
    strokeOpacity: r.getAttribute('stroke-opacity'), sw: num(r.getAttribute('stroke-width')),
  });
  const box = (el) => {
    const r = el.getBoundingClientRect();
    let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
    // Blurred shadows are drawn outside the geometry: include the filter regions.
    el.querySelectorAll('filter').forEach((f) => {
      const fx = num(f.getAttribute('x')), fy = num(f.getAttribute('y')), fw = num(f.getAttribute('width')), fh = num(f.getAttribute('height'));
      x0 = Math.min(x0, fx); y0 = Math.min(y0, fy); x1 = Math.max(x1, fx + fw); y1 = Math.max(y1, fy + fh);
    });
    const pad = 6;
    return { x: Math.floor(x0 - pad), y: Math.floor(y0 - pad), w: Math.ceil(x1 - x0 + pad * 2), h: Math.ceil(y1 - y0 + pad * 2) };
  };
  // The phone screens in Go With and Chat are flat lists of shapes. Group them into the
  // things a person sees arrive one at a time (a card, a message), so the page can reveal
  // them in turn as the section scrolls. Shapes are grouped by vertical overlap: a new group
  // starts where there is a gap of more than 9 px (measured on the desktop phone, whose
  // screen is 614.6 px tall; the phone layout's smaller screen scales it down). The header
  // is the first group and only takes shapes that overlap it, so it stays apart from the
  // poster below. It never moves; neither does Chat's last group (the message box).
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const stepsFor = (el, name) => {
    // the phone layout wraps the phone in an unnamed group, so read the name from inside
    const phoneId = /^Phone \//.test(name) ? name : ((el.querySelector('g[id^="Phone / "]') || el).getAttribute('id') || '');
    if (!/^Phone \/ (Go With|Chat)$/.test(phoneId)) return 0;
    const screen = [...el.querySelectorAll('g')].find((g) => g.getAttribute('id') === 'Screen');
    if (!screen) return 0;
    const holder = screen.querySelector(':scope > g[clip-path]') || screen;
    const full = holder.getBoundingClientRect().height;
    const gap = (9 * full) / 614.6;
    // the screen's own backdrop (one shape as tall as the screen) stays put, outside the groups
    const kids = [...holder.children].filter((c) => !/^(clippath|defs|filter)$/i.test(c.tagName) && c.getBoundingClientRect().height < full * 0.9);
    const groups = [];
    kids.forEach((c) => {
      const r = c.getBoundingClientRect();
      const g = groups[groups.length - 1];
      if (g && r.top <= g.bottom + (groups.length === 1 ? 0 : gap)) { g.items.push(c); g.bottom = Math.max(g.bottom, r.bottom); }
      else groups.push({ items: [c], top: r.top, bottom: r.bottom });
    });
    // a hairline (a divider) belongs with the group above it
    for (let i = groups.length - 1; i > 0; i--) {
      if (groups[i].bottom - groups[i].top < 5) { groups[i - 1].items.push(...groups[i].items); groups.splice(i, 1); }
    }
    const last = phoneId === 'Phone / Chat' ? groups.length - 1 : groups.length;
    let k = 0;
    groups.forEach((g, i) => {
      if (i === 0 || i >= last) return;
      const w = document.createElementNS(SVG_NS, 'g');
      w.setAttribute('class', 'step');
      w.setAttribute('data-k', String(k++));
      g.items[0].parentNode.insertBefore(w, g.items[0]);
      g.items.forEach((c) => w.appendChild(c));
    });
    return k;
  };
  // The design has a few shapes with an empty presentation attribute (fill=""). A browser
  // ignores an invalid value, so the shape inherits from its group, but once the shape is
  // lifted out of that group it would fall back to the default (black). Pin the inherited
  // value onto the shape before serialising it.
  const art = (el, name) => {
    [el, ...el.querySelectorAll('*')].forEach((n) => {
      ['fill', 'stroke'].forEach((a) => {
        if (n.getAttribute(a) === '') n.setAttribute(a, getComputedStyle(n)[a]);
      });
    });
    const b = box(el);
    const steps = stepsFor(el, name);
    return { k: 'art', name, ...b, ...(steps ? { steps } : null), html: el.outerHTML };
  };

  const items = [];
  const bg = [];
  let defs = '';
  let unnamed = 0;
  let join = null; // the curved top edge: its clip path's id and the line the wave centres on

  const walk = (el, depth) => {
    const tag = el.tagName.toLowerCase();
    const id = el.getAttribute('id') || '';
    if (tag === 'defs') { defs += el.innerHTML; return; }
    // The previous section's colour (shown through the curved top edge) and the section's own background.
    if (id === 'Previous section') { bg.push(el.outerHTML); return; }
    if (id === 'Background') {
      // Everything after the base fill is a "far" shape the page slides slowly as the section
      // passes. They are clipped by the curved top edge, so the joins stay where they are.
      // data-far says which edges of the section a shape touches (t, b): the page only slides
      // such a shape away from that edge, so it never uncovers a strip of the base fill.
      [...el.children].slice(1).forEach((c) => {
        if (/^(clippath|defs|filter)$/i.test(c.tagName)) return;
        const bb = c.getBBox();
        c.setAttribute('data-far', (bb.y <= 1.5 ? 't' : '') + (bb.y + bb.height >= H - 1.5 ? 'b' : ''));
        c.setAttribute('data-by', `${clean(bb.y)},${clean(bb.height)}`);
      });
      const clip = /#([^)]+)/.exec(el.getAttribute('clip-path') || '');
      const wave = clip && svg.querySelector('#' + CSS.escape(clip[1]) + ' path');
      if (wave) {
        // the wave itself, without the "V3000 H0 z" that closes it downwards
        const probe = document.createElementNS(SVG_NS, 'path');
        probe.setAttribute('d', wave.getAttribute('d').split('V')[0]);
        svg.appendChild(probe);
        const bb = probe.getBBox();
        probe.remove();
        join = { clip: clip[1], y0: clean(bb.y + bb.height / 2), amp: clean(bb.height / 2) };
      }
      bg.push(el.outerHTML);
      return;
    }
    if (tag === 'rect' && !bg.length && depth === 0 && num(el.getAttribute('width')) >= W - 1) { bg.push(el.outerHTML); return; }
    // The groups of friends in the Closing section come from the character sheet instead
    // (scripts/extract-friends.js): they are anchored to the window's corners, not placed in the stage.
    if (/^Friends (left|right)$/.test(id)) return;
    if (tag === 'text') { items.push(textItem(el)); return; }
    if (tag === 'g' && (id === 'Copy' || id === 'Nav')) { [...el.children].forEach((c) => walk(c, depth + 1)); return; }
    if (tag === 'g' && id.startsWith('Button /')) {
      items.push({ k: 'button', name: id.slice(9), rect: rectItem(el.querySelector('rect')), label: textItem(el.querySelector('text')) });
      return;
    }
    if (tag === 'g' && id.startsWith('Filter /')) {
      items.push({ k: 'chip', name: id.slice(9), rect: rectItem(el.querySelector('rect')), label: textItem(el.querySelector('text')) });
      return;
    }
    if (tag === 'g' && id.startsWith('Question /')) {
      const c = el.querySelector('circle');
      items.push({ k: 'question', name: id.slice(11), rect: rectItem(el.querySelector('rect')), label: textItem(el.querySelector('text')), plus: { cx: num(c.getAttribute('cx')), cy: num(c.getAttribute('cy')), r: num(c.getAttribute('r')), fill: c.getAttribute('fill') }, icon: el.querySelector('path').getAttribute('stroke') });
      return;
    }
    if (tag === 'g' && id === 'Email sign-up') {
      const btn = el.querySelector('g[id^="Button /"]');
      const field = el.querySelector(':scope > rect');
      const ph = el.querySelector(':scope > text');
      items.push({ k: 'form', field: rectItem(field), placeholder: textItem(ph), button: { rect: rectItem(btn.querySelector('rect')), label: textItem(btn.querySelector('text')) } });
      return;
    }
    if (tag === 'g' && id.startsWith('Tile /')) {
      const photo = [...el.querySelectorAll('rect')].find((r) => /url\(#(?:m-)?p\d+\)/.test(r.getAttribute('fill') || ''));
      const rot = /rotate\(([-\d.]+)(?:\s+([-\d.]+)\s+([-\d.]+))?\)/.exec(el.getAttribute('transform') || '');
      const labelRect = [...el.querySelectorAll('rect')].find((r) => r !== photo && (r.getAttribute('fill') || '') === '#0A0A0C');
      const texts = [...el.querySelectorAll('text')].map(textItem);
      items.push({ k: 'tile', name: id.slice(7), rect: rectItem(photo), pattern: /url\(#((?:m-)?p\d+)\)/.exec(photo.getAttribute('fill'))[1], rot: rot ? { a: num(rot[1]), cx: num(rot[2]), cy: num(rot[3]) } : null, label: labelRect ? { rect: rectItem(labelRect), texts } : null });
      return;
    }
    if (tag === 'g' || tag === 'path' || tag === 'rect' || tag === 'circle' || tag === 'ellipse') {
      items.push(art(el, id || 'unnamed-' + (unnamed++)));
    }
  };
  [...svg.children].forEach((c) => walk(c, 0));
  return { W, H, defs, bg, items, join };
}

// Font metrics (ascent/descent as a fraction of the font size), measured with the
// real fonts so a text block can be placed by its baseline.
async function measureFonts(page) {
  return page.evaluate(async () => {
    const out = {};
    for (const [fam, w] of [['Gabarito', 800], ['Manrope', 500]]) {
      await document.fonts.load(`${w} 100px ${fam}`);
      const c = document.createElement('canvas').getContext('2d');
      c.font = `${w} 100px ${fam}`;
      const m = c.measureText('Hxg');
      out[fam] = { asc: m.fontBoundingBoxAscent / 100, desc: m.fontBoundingBoxDescent / 100 };
    }
    return out;
  });
}

(async () => {
  const b64 = (f) => fs.readFileSync(path.join(FONTS, f)).toString('base64');
  const fontCss = `
    @font-face { font-family: 'Gabarito'; font-weight: 800; src: url(data:font/woff2;base64,${b64('Gabarito-800-latin.woff2')}) format('woff2'); }
    @font-face { font-family: 'Manrope'; font-weight: 200 800; src: url(data:font/woff2;base64,${b64('Manrope-latin.woff2')}) format('woff2'); }`;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1400 });

  const paths = new Map(); // d -> id
  const sprite = []; // { sec, html }: defs fragments, already id-prefixed
  const usage = new Map(); // shared path id -> set of sections that draw it
  let curSec = null;
  const images = {}; // pattern image id -> { buf, ext } (desktop wall only)
  const result = { desktop: {}, phone: {} };
  let metrics = null;

  for (const variant of ['desktop', 'phone']) {
    for (let i = 0; i < SECTIONS.length; i++) {
      const name = SECTIONS[i];
      curSec = name;
      const svgText = fs.readFileSync(file(variant, i), 'utf8');
      await page.setContent(`<!doctype html><html><head><style>${fontCss} body{margin:0}</style></head><body>${svgText}</body></html>`);
      if (!metrics) metrics = await measureFonts(page);
      await page.evaluate(() => document.fonts.ready);
      const data = await page.evaluate(inPage);
      const K = (variant === 'desktop' ? 'd' : 'p') + (i + 1);

      // Wall photos: each design crops its own copy of every photo to the tile's shape, so
      // both are saved (the phone's as <name>-m.jpg) and the page picks one per layout.
      if (name === 'wall') {
        for (const m of data.defs.matchAll(/<image id="((?:m-)?i\d+)"[^>]*?href="data:image\/(jpeg|png|webp);base64,([^"]+)"/g)) images[m[1]] = { buf: Buffer.from(m[3], 'base64'), ext: m[2] === 'jpeg' ? 'jpg' : m[2] };
      }
      const hostImages = name === 'host';

      const kebab = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const tileImg = {};
      if (name === 'wall') {
        for (const m of data.defs.matchAll(/<pattern id="((?:m-)?p\d+)"[^>]*><use [^>]*href="#((?:m-)?i\d+)"/g)) tileImg[m[1]] = m[2];
      }

      // ---- ids: keep only the ones that are referenced, and make them unique per section
      const blob = data.defs + data.bg.join('') + data.items.map((it) => it.html || '').join('');
      const referenced = new Set([...blob.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]).concat([...blob.matchAll(/href="#([^"]+)"/g)].map((m) => m[1])));
      const fix = (html) => html
        .replace(/ xlink:href=/g, ' href=')
        .replace(/ xml:space="preserve"/g, '')
        .replace(/ id="([^"]*)"/g, (_, id) => (referenced.has(id) ? ` id="${K}_${id}"` : ''))
        .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${K}_${id})`)
        .replace(/href="#([^"]+)"/g, (_, id) => `href="#${K}_${id}"`);

      // ---- share long path data
      const share = (html) => html.replace(/<path\b([^>]*?)\sd="([^"]{300,})"([^>]*?)\/?>(?:<\/path>)?/g, (_, a, d, z) => {
        let id = paths.get(d);
        if (!id) { id = 'g' + paths.size; paths.set(d, id); }
        if (!usage.has(id)) usage.set(id, new Set());
        usage.get(id).add(curSec);
        return `<use href="#${id}"${a}${z}/>`;
      });

      // ---- defs: drop the big photo images and their patterns (Wall tiles are rendered as <img>)
      let defs = data.defs;
      if (name === 'wall') defs = defs.replace(/<pattern\b[^>]*>.*?<\/pattern>/gs, '').replace(/<image\b[^>]*\/>/g, '').replace(/<image\b[^>]*>.*?<\/image>/gs, '');
      if (!hostImages) defs = defs.replace(/<image\b[^>]*>(?:<\/image>)?/g, '');
      sprite.push({ sec: name, html: share(fix(defs)) });

      const items = data.items.map((it) => {
        if (it.k === 'art') {
          const html = share(fix(it.html));
          return { k: 'art', name: it.name, x: it.x, y: it.y, w: it.w, h: it.h, ...(it.steps ? { steps: it.steps } : null), html };
        }
        if (it.k === 'tile') {
          const imgId = tileImg[it.pattern] || null;
          const file = `${kebab(it.name)}${variant === 'phone' ? '-m' : ''}.jpg`;
          if (imgId && images[imgId]) {
            fs.mkdirSync(WALL, { recursive: true });
            fs.writeFileSync(path.join(WALL, file), images[imgId].buf);
          }
          return { ...it, pattern: undefined, file };
        }
        return it;
      });

      // ---- the host card's thumbnail is the only photo left inside an art piece; keep it as is.
      const bgHtml = share(fix(data.bg.join('')));
      result[variant][name] = { w: data.W, h: data.H, bg: bgHtml, join: data.join ? { clip: `${K}_${data.join.clip}`, y0: data.join.y0, amp: data.join.amp } : null, items };
    }
  }
  await browser.close();

  // ---- text: place by first baseline using the measured metrics
  const place = (t) => {
    const m = metrics[t.family] || metrics.Manrope;
    const lines = t.lines;
    const lh = lines.length > 1 ? Math.round((lines[lines.length - 1].y - lines[0].y) / (lines.length - 1) * 100) / 100 : Math.round(t.size * 1.3 * 100) / 100;
    const baselineInBox = (lh - (m.asc + m.desc) * t.size) / 2 + m.asc * t.size;
    const centres = lines.map((l) => l.x + l.len / 2);
    // Lines that start at the same x are left-aligned; lines that start at different x
    // but share a centre are centred (the design pre-computes each line's x).
    const xs = lines.map((l) => l.x);
    const leftAligned = Math.max(...xs) - Math.min(...xs) < 0.6;
    const centred = t.anchor === 'middle' || (!leftAligned && lines.length > 1 && Math.max(...centres) - Math.min(...centres) < 1.6) || t.anchor === 'end';
    return {
      k: 'text', family: t.family, size: t.size, weight: t.weight, ls: t.ls, fill: t.fill, fillOpacity: t.fillOpacity,
      lines: lines.map((l) => l.t),
      lh, top: Math.round((lines[0].y - baselineInBox) * 100) / 100,
      x: Math.round(Math.min(...lines.map((l) => l.x)) * 100) / 100,
      width: Math.round(Math.max(...lines.map((l) => l.len)) * 100) / 100,
      ...(t.anchor === 'end' ? { align: 'right', right: lines[0].x } : centred ? { align: 'center', cx: Math.round(centres[0] * 100) / 100 } : {}),
    };
  };
  const fixText = (it) => {
    if (it.k === 'text') return place(it);
    if (it.k === 'button' || it.k === 'chip') return { ...it, label: place(it.label) };
    if (it.k === 'question') return { ...it, label: place(it.label) };
    if (it.k === 'form') return { ...it, placeholder: place(it.placeholder), button: { ...it.button, label: place(it.button.label) } };
    if (it.k === 'tile' && it.label) return { ...it, label: { rect: it.label.rect, texts: it.label.texts.map(place) } };
    return it;
  };
  for (const v of ['desktop', 'phone']) for (const n of SECTIONS) result[v][n].items = result[v][n].items.map(fixText);

  fs.mkdirSync(OUT, { recursive: true });
  // Two sprites. The Host and Closing sections are far down the page and hold the two
  // heaviest drawings (the flying hero, the groups of friends), so their definitions
  // load as a separate chunk once the visitor is near them.
  const LATE = new Set(['host', 'closing']);
  const isLate = (id) => [...usage.get(id)].every((s) => LATE.has(s));
  const spriteOf = (late) => '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>'
    + sprite.filter((s) => LATE.has(s.sec) === late).map((s) => s.html).join('')
    + [...paths].filter(([, id]) => isLate(id) === late).map(([d, id]) => `<path id="${id}" d="${d}"/>`).join('') + '</defs></svg>';
  fs.writeFileSync(path.join(OUT, 'sprite.js'), `// Generated by scripts/extract-design-art.js. Do not edit.\nexport default ${JSON.stringify(spriteOf(false))};\n`);
  fs.writeFileSync(path.join(OUT, 'spriteLate.js'), `// Generated by scripts/extract-design-art.js. Do not edit.\nexport default ${JSON.stringify(spriteOf(true))};\n`);
  for (const v of ['desktop', 'phone']) {
    const body = { w: v === 'desktop' ? 1440 : 390, sections: result[v] };
    fs.writeFileSync(path.join(OUT, `${v}.js`), `// Generated by scripts/extract-design-art.js. Do not edit.\nexport default ${JSON.stringify(body)};\n`);
  }
  fs.writeFileSync(path.join(OUT, 'metrics.json'), JSON.stringify(metrics, null, 2) + '\n');

  const size = (f) => (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0) + ' KB';
  console.log('sprite.js', size('sprite.js'), '| spriteLate.js', size('spriteLate.js'), '| desktop.js', size('desktop.js'), '| phone.js', size('phone.js'), '| shared paths', paths.size);
  console.log('metrics', JSON.stringify(metrics));
})().catch((e) => { console.error(e); process.exit(1); });
