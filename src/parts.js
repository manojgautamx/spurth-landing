// Building blocks that turn the design data (src/design/*.js) into DOM. Everything
// that is text or a control is real HTML (headings, links, buttons, a form, an
// accordion); the drawn artwork is inline SVG. Positions are the design's own pixels:
// the section's "stage" scales them to fit the window.
import React, { useContext, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { Fonts } from './theme/fonts';
import { Depth, MotionContext } from './motion';
import { WEB3FORMS_KEY, WAITLIST_ENDPOINT, WAITLIST_MESSAGE, WAITLIST_INBOX } from './config';

// ---- helpers

export function goTo(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

// Same-page links scroll the page's own scroll container; the href keeps them real links.
export const jump = (id) => (e) => { e.preventDefault(); goTo(id); };

function alpha(hex, a) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export const artSvg = (it) => `<svg xmlns="${SVG_NS}" viewBox="${it.x} ${it.y} ${it.w} ${it.h}" width="${it.w}" height="${it.h}" style="display:block;overflow:visible">${it.html}</svg>`;

const family = (t) => (t.family === 'Gabarito' ? Fonts.display : Fonts.body);

// ---- artwork

// One drawn piece, placed by its design box. `rule` says how it moves:
//   Depth props (speed, mode, travel, driftX, enter, from, delay)
//   still   no scroll motion
//   pop     {i}: faces pop in one after another when the page loads (hero)
//   bob     idle float (with the hero's pop-in)
//   idle    {i}: a slow, small float and sway, out of step with its neighbours (heads
//           elsewhere on the page); idleAmp sets how far it floats, in px
//   pointer k px of follow-the-mouse
//   phoneIn the hero phone rises, tilts and settles on load
// An item with `steps` is a phone whose screen is drawn as that many `.step` groups (the
// cards or messages); src/effects.js brings them in one by one as the page scrolls.
export function Art({ item, rule = {}, label, tag }) {
  const { still, pop, bob, idle, idleAmp, pointer, phoneIn, ...depth } = rule;
  let inner = (
    <div style={{ width: '100%', height: '100%' }} dangerouslySetInnerHTML={{ __html: artSvg(item) }} data-steps={item.steps || undefined} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
  );
  const classes = [];
  if (pop != null) classes.push('face-pop');
  if (bob) classes.push('face-bob');
  if (phoneIn) classes.push('phone-in');
  if (idle != null) classes.push('face-idle');
  const k = pop || idle || 0;
  if (classes.length) inner = <div className={classes.join(' ')} style={{ '--i': k, '--d': `${3.6 + (k % 4) * 0.5}s`, ...(idleAmp ? { '--amp': `${idleAmp}px` } : null), width: '100%', height: '100%' }}>{inner}</div>;
  if (pointer) inner = <div className="px" style={{ '--k': pointer, width: '100%', height: '100%' }}>{inner}</div>;
  const Tag = tag || null;
  if (still) {
    return <div style={{ position: 'absolute', left: item.x, top: item.y, width: item.w, height: item.h, pointerEvents: 'none' }}>{inner}</div>;
  }
  return <Depth box={item} {...depth}>{inner}</Depth>;
}

// ---- text

// A block of text placed by its first baseline (see scripts/extract-design-art.js).
export function Copy({ t, as: Tag = 'p', href, onClick, offset, className, children }) {
  const ox = offset ? offset.x : 0;
  const oy = offset ? offset.y : 0;
  const style = {
    position: 'absolute', margin: 0, padding: 0, whiteSpace: 'pre',
    fontFamily: family(t), fontSize: t.size, fontWeight: t.weight, letterSpacing: t.ls,
    lineHeight: `${t.lh}px`, color: t.fill, top: t.top - oy, textDecoration: 'none',
    ...(t.fillOpacity ? { opacity: t.fillOpacity } : null),
    ...(t.align === 'center' ? { left: t.cx - ox, transform: 'translateX(-50%)', textAlign: 'center' }
      : t.align === 'right' ? { left: t.right - ox, transform: 'translateX(-100%)', textAlign: 'right' }
      : { left: t.x - ox }),
  };
  const props = Tag === 'a' ? { href, onClick } : {};
  return <Tag className={className} style={style} {...props}>{children || t.lines.join('\n')}</Tag>;
}

// ---- controls

// A pill button from the design (filled, or outlined when `rect.fill` is none).
export function Cta({ item, href, onClick }) {
  const { rect: r, label: l } = item;
  const sw = r.sw || 0;
  const style = {
    position: 'absolute', left: r.x - sw / 2, top: r.y - sw / 2, width: r.w + sw, height: r.h + sw,
    boxSizing: 'border-box', borderRadius: r.rx + sw / 2,
    background: r.fill === 'none' ? 'transparent' : r.fill,
    border: r.stroke ? `${sw}px solid ${alpha(r.stroke, r.strokeOpacity == null ? 1 : r.strokeOpacity)}` : 'none',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: l.fill, fontFamily: family(l), fontSize: l.size, fontWeight: l.weight, letterSpacing: l.ls,
    textDecoration: 'none', whiteSpace: 'nowrap', cursor: 'pointer',
  };
  return <a className="cta" href={href} onClick={onClick} style={style}>{l.lines[0]}</a>;
}

export function Chip({ item, selected, onSelect }) {
  const { rect: r, label: l } = item;
  const style = {
    position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, boxSizing: 'border-box', borderRadius: r.rx,
    background: selected ? '#0A0A0C' : '#F4F3F9', color: selected ? '#fff' : '#0A0A0C',
    border: 'none', padding: 0, cursor: 'pointer',
    fontFamily: family(l), fontSize: l.size, fontWeight: l.weight, letterSpacing: l.ls, whiteSpace: 'nowrap',
  };
  return <button type="button" className="cta" aria-pressed={selected} onClick={onSelect} style={style}>{l.lines[0]}</button>;
}

// ---- photo wall

const WALL_ALT = {
  'High five': 'Two friends in sunglasses pointing at the camera',
  'Gaming setup': 'Two friends running hand in hand through tall grass at golden hour',
  Futsal: 'Two friends running through a grassy field',
  'Study group': 'Three friends laughing, one holding a camcorder',
  Hike: 'Three friends sitting in the grass above forested hills at dusk',
  'Hilltop jump': 'Friends jumping in the air on a hillside',
  'Rooftop drinks': 'A friend striking a pose on a rocky summit',
  'Beach at sunset': 'Two people lying on the grass beside a mountain river',
  'City walk': 'Two people meditating in an alpine meadow',
};

// A tilted photo card. The photo comes from src/assets/wall/ (saved from the design).
export function Tile({ item, src, rule }) {
  const { rect: r, rot, label } = item;
  const inner = (
    <div style={{ width: '100%', height: '100%', borderRadius: r.rx, transform: rot ? `rotate(${rot.a}deg)` : undefined, boxShadow: '10px 18px 34px rgba(26,15,106,0.45)', overflow: 'hidden', background: '#4A3DB8', position: 'relative' }}>
      <img src={src} alt={WALL_ALT[item.name] || ''} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      {label && (
        <div style={{ position: 'absolute', left: label.rect.x - r.x, top: label.rect.y - r.y, width: label.rect.w, height: label.rect.h, borderRadius: label.rect.rx, background: 'rgba(10,10,12,0.88)' }}>
          {label.texts.map((t, i) => <Copy key={i} t={t} offset={{ x: label.rect.x, y: label.rect.y }} />)}
        </div>
      )}
    </div>
  );
  return <Depth box={{ x: r.x, y: r.y, w: r.w, h: r.h }} {...rule}>{inner}</Depth>;
}

// ---- category strip: a looping ticker that also moves with the page scroll

// `strip` is the desktop strip section (one repeating cycle of labels and faces);
// `k` scales it down for phones. `centerY` is where the middle of the band sits in the
// section's own design px (the strip is 84.8 px of content in a taller, overlapped section).
// It fills the whole window width.
const STRIP_CONTENT_CENTRE = 42.4; // the desktop design's labels and faces centre on this line
export function Marquee({ strip, k, scale, viewW, centerY }) {
  const m = useContext(MotionContext);
  const texts = strip.items.filter((i) => i.k === 'text');
  const faces = strip.items.filter((i) => i.k === 'art');
  const x0 = texts[0].x;
  const period = texts[4].x - x0;
  const unit = k * scale; // track px -> screen px
  const periodPx = period * unit;
  // The track slides left by up to one period (the loop) plus up to one more (the scroll nudge).
  const copies = Math.ceil(viewW / periodPx) + 3;
  const top = (centerY - STRIP_CONTENT_CENTRE * k) * scale;
  const nudge = m && !m.reduced
    ? Animated.multiply(Animated.modulo(Animated.multiply(m.scrollY, 0.25), periodPx), -1)
    : 0;

  // Only the first copy is read out; the rest are the same words repeated to fill the width.
  const cycle = (n) => (
    <div key={n} aria-hidden={n > 0 ? 'true' : undefined} style={{ position: 'absolute', left: 0, top: 0 }}>
      {[0, 1, 2, 3].flatMap((i) => [
        <Copy key={`t${i}`} t={{ ...texts[i], x: texts[i].x - x0 + n * period }} as="span" />,
        <div key={`f${i}`} aria-hidden="true" style={{ position: 'absolute', left: faces[i].x - x0 + n * period, top: faces[i].y, width: faces[i].w, height: faces[i].h }} dangerouslySetInnerHTML={{ __html: artSvg(faces[i]) }} />,
      ])}
    </div>
  );

  return (
    <div className="marquee" role="group" aria-label="Sports, Fitness, Adventure, Education" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '100%', overflow: 'hidden' }}>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', transform: [{ translateX: nudge }] }}>
        <div className="marquee-track" style={{ '--period': periodPx, position: 'absolute', left: 0, top: 0, width: 1, height: 1 }}>
          <div style={{ position: 'absolute', left: x0 * unit, top, transform: `scale(${unit})`, transformOrigin: '0 0', width: copies * period, height: 100 }}>
            {Array.from({ length: copies }, (_, n) => cycle(n))}
          </div>
        </div>
      </Animated.View>
    </div>
  );
}

// ---- questions

export function Faq({ items, answers }) {
  const [open, setOpen] = useState(null);
  const q0 = items[0].rect;
  // Rows that share an x form a column; each column is a stack with the design's gap.
  const cols = [];
  items.forEach((it) => {
    let c = cols.find((col) => Math.abs(col.x - it.rect.x) < 1);
    // The design strokes each card with a line centred on its edge, so the card's outer box is half a stroke bigger all round.
    if (!c) { c = { x: it.rect.x, y: it.rect.y, w: it.rect.w, sw: it.rect.sw, rows: [] }; cols.push(c); }
    c.rows.push(it);
  });
  const rowGap = (() => {
    const col = cols.find((c) => c.rows.length > 1) || cols[0];
    return col.rows.length > 1 ? col.rows[1].rect.y - (col.rows[0].rect.y + col.rows[0].rect.h + col.sw) : 16;
  })();

  return (
    <>
      {cols.map((col) => (
        <div key={col.x} style={{ position: 'absolute', left: col.x - col.sw / 2, top: col.y - col.sw / 2, width: col.w + col.sw, display: 'flex', flexDirection: 'column', gap: rowGap }}>
          {col.rows.map((it) => {
            const { rect: r, label: l, plus } = it;
            const isOpen = open === it.name;
            const id = 'faq-' + it.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            return (
              <div key={it.name} data-faq-item="" style={{ borderRadius: r.rx + r.sw / 2, background: r.fill, boxShadow: `inset 0 0 0 ${r.sw}px ${r.stroke}`, overflow: 'hidden' }}>
                <h3 style={{ margin: 0 }}>
                  <button
                    type="button" className="faq-q" aria-expanded={isOpen} aria-controls={id}
                    onClick={() => setOpen(isOpen ? null : it.name)}
                    style={{ width: '100%', height: r.h + r.sw, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', padding: `0 ${r.x + r.w + r.sw / 2 - (plus.cx + plus.r)}px 0 ${l.x - r.x + r.sw / 2}px`, fontFamily: family(l), fontSize: l.size, fontWeight: l.weight, letterSpacing: l.ls, color: l.fill }}
                  >
                    <span data-faq-q="" style={{ whiteSpace: 'nowrap' }}>{l.lines[0]}</span>
                    <span aria-hidden="true" style={{ flex: 'none', width: plus.r * 2, height: plus.r * 2, borderRadius: '50%', background: plus.fill, display: 'grid', placeItems: 'center' }}>
                      <svg width={plus.r * 1.1} height={plus.r * 1.1} viewBox="0 0 24 24" style={{ transform: isOpen ? 'rotate(45deg)' : 'none', transition: 'transform .25s ease' }}>
                        <path d="M12 5v14M5 12h14" stroke={it.icon} strokeWidth="2.4" strokeLinecap="round" fill="none" />
                      </svg>
                    </span>
                  </button>
                </h3>
                <div id={id} role="region" className={'faq-a' + (isOpen ? ' open' : '')}>
                  <div style={{ overflow: 'hidden' }}>
                    <p data-faq-a="" style={{ margin: 0, padding: `0 ${l.x - r.x + r.sw / 2}px ${Math.round(r.h * 0.3)}px`, fontFamily: Fonts.body, fontSize: Math.round(l.size * 0.92), lineHeight: 1.55, fontWeight: 500, color: '#4B4858' }}>{answers[it.name]}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}

// ---- email sign-up

export function SignupForm({ item }) {
  const { field, button, placeholder } = item;
  const [email, setEmail] = useState('');
  const [honey, setHoney] = useState('');
  const [state, setState] = useState('idle'); // idle | invalid | sending | done | mailed | error
  const inputRef = useRef(null);
  const stacked = button.rect.y > field.y + field.h - 1; // phones: the button sits under the field

  const submit = async (e) => {
    e.preventDefault();
    const v = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(v)) { setState('invalid'); if (inputRef.current) inputRef.current.focus(); return; }
    if (!WAITLIST_ENDPOINT) {
      // No destination configured yet (src/config.js): hand the address to the visitor's mail app.
      const body = `I want to be beta tester. My email: ${v}`;
      window.location.href = `mailto:${WAITLIST_INBOX}?subject=${encodeURIComponent('Spurth beta tester')}&body=${encodeURIComponent(body)}`;
      setState('mailed');
      return;
    }
    setState('sending');
    try {
      // `email` becomes the mail's reply-to; `botcheck` is a trap field bots fill in (it is hidden).
      const res = await fetch(WAITLIST_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: WEB3FORMS_KEY, from_name: 'Spurth website', subject: `Spurth beta tester: ${v}`, email: v, message: WAITLIST_MESSAGE, botcheck: honey }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success !== true) throw new Error(data.message || String(res.status));
      setEmail('');
      setState('done');
    } catch (err) {
      setState('error');
    }
  };

  const message = {
    invalid: ['Enter a valid email address.', '#FF8563'],
    sending: ['Sending…', '#B9B6C6'],
    done: ["You're in. We'll email you when the beta opens.", '#50E6E3'],
    mailed: ['Your email app should have opened with a message to send. Nothing is saved until you send it.', '#50E6E3'],
    error: ['Something went wrong. Please try again in a moment.', '#FF8563'],
  }[state];
  const bottom = Math.max(field.y + field.h, button.rect.y + button.rect.h);
  const cx = field.x + (stacked ? field.w / 2 : field.w / 2);
  const inputLeft = placeholder.x - field.x;
  const inputW = stacked ? field.w - inputLeft * 2 : button.rect.x - field.x - inputLeft - 8;
  const l = button.label;

  return (
    <form onSubmit={submit} noValidate aria-label="Get early access" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      <div className="signup-field" style={{ position: 'absolute', left: field.x, top: field.y, width: field.w, height: field.h, borderRadius: field.rx, background: field.fill, pointerEvents: 'auto' }}>
        <input
          ref={inputRef} className="signup-input" type="email" name="email" autoComplete="email" inputMode="email"
          placeholder="Your email" aria-label="Your email" value={email}
          onChange={(e) => { setEmail(e.target.value); if (state !== 'idle') setState('idle'); }}
          style={{ position: 'absolute', left: inputLeft, top: 0, width: inputW, height: '100%', border: 0, outline: 0, background: 'transparent', padding: 0, fontFamily: Fonts.body, fontSize: placeholder.size, fontWeight: 500, color: '#0A0A0C' }}
        />
      </div>
      <input type="text" name="_honey" tabIndex={-1} autoComplete="off" aria-hidden="true" value={honey} onChange={(e) => setHoney(e.target.value)} style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} />
      <button
        type="submit" className="cta" disabled={state === 'sending'}
        style={{ position: 'absolute', left: button.rect.x, top: button.rect.y, width: button.rect.w, height: button.rect.h, borderRadius: button.rect.rx, background: button.rect.fill, color: l.fill, border: 0, cursor: 'pointer', pointerEvents: 'auto', fontFamily: family(l), fontSize: l.size, fontWeight: l.weight, letterSpacing: l.ls, whiteSpace: 'nowrap' }}
      >
        {l.lines[0]}
      </button>
      {message && (
        <p role="status" style={{ position: 'absolute', left: cx, top: bottom + 18, transform: 'translateX(-50%)', width: Math.max(field.w, 340), margin: 0, textAlign: 'center', fontFamily: Fonts.body, fontSize: 15, lineHeight: '21px', fontWeight: 600, color: message[1], pointerEvents: 'auto' }}>{message[0]}</p>
      )}
    </form>
  );
}
