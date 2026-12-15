// Scroll effects that live inside the section artwork rather than around it. Depth
// (src/motion.js) slides whole pieces of art; this file reaches into the drawings the
// design came as, to move the parts of them that Depth cannot:
//
//   far layer   the blobs and lines in each section's background drift at the `far`
//               depth, which trails the page, so the backdrop falls behind the artwork in front of it
//               (by at most 40 design px, so the joins between sections hide its edges).
//   joins       the curved top edge of a section flexes by up to 10 px as it passes.
//               Desktop only, since the curves are small on a phone.
//   steps       the cards in Go With's phone and the messages in Chat's phone arrive one
//               by one. On a desktop they are scrubbed: tied to the scroll position
//               (inside the pin of Go With and Chat), and
//               they go back out when scrolling back up. On a phone, or when the window
//               is too tall to pin, they play once, in order, as the phone comes into view.
//
// The scroll offset is the page's one Animated.Value. Everything here is written straight
// to the few elements it moves (transform, opacity, one clip path), once per scroll event,
// with no layout reads. People who ask for reduced motion get none of it: the drawings stay
// exactly as the design has them.
import { useLayoutEffect } from 'react';
import { DEPTH, MAX_TRAVEL, crossT } from './motion';

const SVG_NS = 'http://www.w3.org/2000/svg';
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (q) => 1 - (1 - q) * (1 - q) * (1 - q);

// A step slides this far up as it arrives (the phone art's own units).
const STEP_RISE = 34;
// Each step's own share of the scrub, and the most the curved joins flex (screen px).
const STEP_WINDOW = 0.26;
const JOIN_FLEX = 10;
// The most a background shape slides (design px) each way.
const FAR_CAP = { wide: 40, narrow: 24 };

// Only does the work while the scroll offset is near the range, with one last call on the
// way out so the effect is left at its end state.
function gated(lo, hi, run) {
  let was = false;
  return (y) => {
    const inside = y > lo && y < hi;
    if (!inside && !was) return;
    was = inside;
    run(y);
  };
}

// Where a section's steps play. `s` is the section's geometry ({ name, top, h, pin }).
function stepPlan(s, { wide, vh }) {
  if (!wide) return { scrub: false, at: s.top - vh * 0.45 };
  if (s.pin) return { scrub: true, from: s.pin.start - vh * 0.45, to: s.pin.start + s.pin.len * 0.75 };
  if (s.name === 'chat') {
    const pose = s.top + (s.h - vh) / 2; // where the section is centred, as the design draws it
    return { scrub: true, from: pose - vh * 0.7, to: pose };
  }
  return { scrub: false, at: s.top - vh * 0.45 };
}

// `geo` is one { name, top, h, pin } per section (screen px); `data` is the design's
// section data for the layout in use.
export function useScrollEffects({ scrollY, reduced, wide, scale, vh, geo, data, lateSprite }) {
  const key = geo.map((g) => [g.top, g.h, g.pin ? g.pin.start : '', g.pin ? g.pin.len : ''].join(',')).join('|');
  useLayoutEffect(() => {
    if (reduced || typeof document === 'undefined') return undefined;
    const main = document.querySelector('main');
    if (!main) return undefined;
    const updates = [];
    const undo = [];
    // The far layer trails the page (DEPTH.far is negative) but by no more than FAR_CAP (design px): the
    // shapes are slid inside their own section, and the joins and overlaps with the sections
    // either side (at least ~50 design px) hide the edge they would otherwise uncover.
    const farRaw = DEPTH.far * MAX_TRAVEL[wide ? 'wide' : 'narrow'];
    const farK = Math.sign(farRaw) * Math.min(Math.abs(farRaw) / scale, wide ? FAR_CAP.wide : FAR_CAP.narrow); // design px

    geo.forEach((s) => {
      const el = main.querySelector(`[data-section="${s.name}"]`);
      const sec = data.sections[s.name];
      if (!el || !sec) return;
      const hero = s.name === 'hero';
      const reach = s.h + (s.pin ? s.pin.len : 0);

      // ---- far layer: the background's blobs and lines
      el.querySelectorAll('[data-far]').forEach((node) => {
        // A shape may already carry a transform of its own, so it moves inside a wrapper.
        let wrap = node.parentNode;
        if (!wrap.hasAttribute('data-fw')) {
          wrap = document.createElementNS(SVG_NS, 'g');
          wrap.setAttribute('data-fw', '');
          node.parentNode.insertBefore(wrap, node);
          wrap.appendChild(node);
        }
        let last = '';
        updates.push(gated(s.top - vh * 1.15, s.top + reach + vh * 0.15, (y) => {
          const along = hero ? -clamp01((y - s.top) / s.h) : crossT(y, s, vh);
          const d = along * farK;
          const v = Math.abs(d) < 0.05 ? '' : `translateY(${d.toFixed(1)}px)`;
          if (v !== last) { last = v; wrap.style.transform = v; }
        }));
        undo.push(() => { wrap.style.transform = ''; });
      });

      // ---- the curved top edge flexes as it passes (desktop)
      if (wide && sec.join) {
        const path = document.getElementById(sec.join.clip) && document.getElementById(sec.join.clip).firstElementChild;
        if (path) {
          const a = Math.min(0.5, JOIN_FLEX / (sec.join.amp * scale));
          let last = '';
          updates.push(gated(s.top - vh * 1.1, s.top + 80, (y) => {
            const sc = 1 - a * crossT(y, s, vh); // flatter on the way in, the design's curve when centred
            const v = Math.abs(sc - 1) < 0.002 ? '' : `matrix(1 0 0 ${sc.toFixed(4)} 0 ${(sec.join.y0 * (1 - sc)).toFixed(2)})`;
            if (v === last) return;
            last = v;
            if (v) path.setAttribute('transform', v); else path.removeAttribute('transform');
          }));
          undo.push(() => path.removeAttribute('transform'));
        }
      }

      // ---- steps: the cards and messages inside a phone screen
      const box = el.querySelector('[data-steps]');
      const steps = box ? [...box.querySelectorAll('.step')] : [];
      if (steps.length) {
        const plan = stepPlan(s, { wide, vh });
        const n = steps.length;
        if (plan.scrub) {
          box.setAttribute('data-steps-mode', 'scrub');
          const gap = n > 1 ? (1 - STEP_WINDOW) / (n - 1) : 0;
          const last = new Array(n).fill('');
          updates.push((y) => {
            const p = clamp01((y - plan.from) / (plan.to - plan.from));
            steps.forEach((g, k) => {
              const q = easeOut(clamp01((p - k * gap) / STEP_WINDOW));
              const v = q.toFixed(3);
              if (v === last[k]) return;
              last[k] = v;
              g.style.opacity = q >= 1 ? '' : v;
              g.style.transform = q >= 1 ? '' : `translateY(${((1 - q) * STEP_RISE).toFixed(1)}px)`;
            });
          });
          undo.push(() => steps.forEach((g) => { g.style.opacity = ''; g.style.transform = ''; }));
        } else {
          // One-way: the page's CSS (.step) animates them in, one after another, once.
          box.setAttribute('data-steps-mode', 'timed');
          steps.forEach((g, k) => g.style.setProperty('--k', k));
          let on = false;
          updates.push((y) => {
            if (!on && y >= plan.at) { on = true; box.classList.add('on'); }
          });
        }
        undo.push(() => { box.removeAttribute('data-steps-mode'); box.classList.remove('on'); steps.forEach((g) => g.style.removeProperty('--k')); });
      }
    });

    const run = (y) => { for (let i = 0; i < updates.length; i++) updates[i](y); };
    const first = typeof scrollY.__getValue === 'function' ? scrollY.__getValue() : 0;
    run(first);
    const id = scrollY.addListener(({ value }) => run(value));
    return () => {
      scrollY.removeListener(id);
      undo.forEach((fn) => fn());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollY, reduced, wide, scale, vh, key, data, lateSprite]);
}
