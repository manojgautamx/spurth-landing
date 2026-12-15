// One depth system for all scroll motion on the page.
//
// Every moving piece of artwork gets a depth. A deeper layer (far) travels a short
// distance while its section crosses the window, a nearer one (near) travels
// further, so the layers slide past each other. Text and buttons never move.
//
//   far  -0.5   background lines: lag well behind the page
//   back -0.2   large illustrations behind the content: lag a little
//   mid   0.4   faces, labels, photos: a little ahead of the page
//   near  0.85  phones and cards: well ahead of it
//
// The sign says which way a layer drifts against the page: a positive depth runs ahead of
// the scroll (it looks nearer), a negative one trails it (it looks further away). Travel is
// `speed x MAX_TRAVEL` pixels either side of the piece's drawn position, 220 px on desktop
// and 90 px on phones, so a near piece out-runs a far one by roughly a fifth of the scroll.
// Only transform and opacity change. A piece sits exactly where the design draws it when
// its section is centred in the window. (The far layer also includes the shapes in each
// section's own background; those are moved by src/effects.js, which shares crossT with
// this file.)
//
// It all hangs off the page's one scroll offset (an Animated.Value). The sections'
// positions are known from the design (they are stacked at fixed offsets), so there
// is nothing to measure and no per-element scroll listener.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Animated, Dimensions } from 'react-native';

export const DEPTH = { far: -0.5, back: -0.2, mid: 0.4, near: 0.85 };
export const MAX_TRAVEL = { wide: 220, narrow: 90 };

// How much scroll an entrance (pop, rise) plays over, as a share of the window's height: long
// enough to watch it happen, done well before the section is centred.
const ENTER_LEN = 0.6;

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange); else mq.addListener(onChange);
    return () => (mq.removeEventListener ? mq.removeEventListener('change', onChange) : mq.removeListener(onChange));
  }, []);
  return reduced;
}

export function useViewportHeight() {
  const [h, setH] = useState(() => Dimensions.get('window').height);
  useEffect(() => {
    const sub = Dimensions.addEventListener('change', ({ window }) => setH(window.height));
    return () => sub?.remove?.();
  }, []);
  return h;
}

// { scrollY, vh, reduced, wide, scale }: shared by the whole page.
export const MotionContext = createContext(null);
// { top, h, pin }: where the current section sits on the page, in screen pixels. `pin`
// is { start, len } for a section that holds still while the page scrolls (see
// LandingPage): the scroll offset it sticks at, and how far the page scrolls while it does.
export const SectionContext = createContext({ top: 0, h: 0, pin: null });

// The scroll offsets a section's depth motion runs between, and its keyframes: +1 as the
// section's top meets the bottom of the window, 0 where the section is centred in the
// window (where the design draws it), -1 as its bottom leaves the top. A pinned section
// is at 0 for the whole pin: it comes to rest centred, holds, then moves on.
export function crossStops(s, vh) {
  const a = s.top - vh;
  const b = s.top + s.h + (s.pin ? s.pin.len : 0);
  return s.pin ? { at: [a, s.pin.start, s.pin.start + s.pin.len, b], t: [1, 0, 0, -1] } : { at: [a, b], t: [1, -1] };
}

// The same keyframes as a number, for effects that are not Animated values.
export function crossT(y, s, vh) {
  const { at, t } = crossStops(s, vh);
  if (y <= at[0]) return t[0];
  for (let i = 1; i < at.length; i++) {
    if (y <= at[i]) return at[i] === at[i - 1] ? t[i] : t[i - 1] + ((t[i] - t[i - 1]) * (y - at[i - 1])) / (at[i] - at[i - 1]);
  }
  return t[t.length - 1];
}

// Positions a piece of art (box in the design's pixels) and moves it with the scroll.
//   speed    a depth name or a number
//   mode     'cross' (default) the piece is on its mark when the section is centred in
//            the window; 'exit' it is on its mark at the top of the page (the hero)
//   travel   multiplier on the depth's travel
//   driftX   sideways travel at the end of the range (design px): a piece arrives
//            displaced towards the middle and drifts outward as its section leaves
//   zoom     a slow swell about the piece's centre (a fraction): smaller as the section
//            arrives, larger as it leaves
//   enter    'pop' (fade + grow), 'rise' (fade + slide up), 'converge' (slide in from
//            `from`), played once as the section arrives; 'fly' (slide in from `from`
//            {x, y, rot}, turning to rest, fading and growing a little) is tied to the
//            scroll and timed by `at`, the piece's own top in the section (design px)
//   delay    pushes the entrance later, in scroll pixels
export function Depth({ box, speed = 'mid', mode = 'cross', travel = 1, driftX = 0, zoom = 0, enter, from, at, delay = 0, children, pointerEvents = 'none', style }) {
  const m = useContext(MotionContext);
  const s = useContext(SectionContext);
  const wrap = { position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h };

  const animated = useMemo(() => {
    if (!m || m.reduced) return null;
    const { scrollY, vh, wide, scale } = m;
    const k = (typeof speed === 'number' ? speed : DEPTH[speed]) * MAX_TRAVEL[wide ? 'wide' : 'narrow'] * travel / scale;
    const clamp = { extrapolate: 'clamp' };
    // 'exit' runs from the top of the page to the end of the section; 'cross' follows the
    // section across the window (see crossStops)
    const stops = crossStops(s, vh);
    const cross = (by) => ({ inputRange: stops.at, outputRange: stops.t.map((t) => t * by) });
    const exit = (end) => ({ inputRange: [s.top, s.top + s.h], outputRange: [0, end] });
    let ty = k ? scrollY.interpolate({ ...(mode === 'exit' ? exit(-k) : cross(k)), ...clamp }) : null;
    const tx = driftX ? scrollY.interpolate({ ...(mode === 'exit' ? exit(driftX) : cross(-driftX)), ...clamp }) : null;

    const transform = [];
    let opacity = null;
    if (zoom && mode !== 'exit') {
      transform.push({ scale: scrollY.interpolate({ inputRange: stops.at, outputRange: stops.t.map((t) => 1 - zoom * t), ...clamp }) });
    }
    if (enter) {
      const start = s.top - vh * 0.95 + delay;
      const p = scrollY.interpolate({ inputRange: [start, start + vh * ENTER_LEN], outputRange: [0, 1], ...clamp });
      if (enter === 'pop') {
        opacity = p.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], ...clamp });
        transform.push({ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) });
      } else if (enter === 'rise') {
        opacity = p.interpolate({ inputRange: [0, 0.7], outputRange: [0, 1], ...clamp });
        const rise = p.interpolate({ inputRange: [0, 1], outputRange: [(from && from.y) || 48, 0] });
        ty = ty ? Animated.add(ty, rise) : rise;
      } else if (enter === 'converge') {
        const f = from || { x: 0, y: 100 };
        const q = scrollY.interpolate({ inputRange: [s.top - vh * 0.95 + delay, s.top - vh * 0.1 + delay], outputRange: [0, 1], ...clamp });
        transform.push({ translateX: q.interpolate({ inputRange: [0, 1], outputRange: [f.x || 0, 0] }) });
        ty = ty ? Animated.add(ty, q.interpolate({ inputRange: [0, 1], outputRange: [f.y || 0, 0] })) : q.interpolate({ inputRange: [0, 1], outputRange: [f.y || 0, 0] });
      } else if (enter === 'fly') {
        // A card flying in from one side, turning as it settles: tied to the scroll, so it
        // plays backwards on the way up. Timed by where the piece itself sits in its
        // section (`at`, design px), not by the section's top, so cards low in a tall
        // section arrive when they do.
        const f = from || { x: 0, y: 60, rot: 0 };
        const a = s.top + (at || 0) * scale - vh * 0.98 + delay;
        const q = scrollY.interpolate({ inputRange: [a, a + vh * 0.3], outputRange: [0, 1], ...clamp });
        opacity = q.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], ...clamp });
        transform.push({ translateX: q.interpolate({ inputRange: [0, 1], outputRange: [f.x || 0, 0] }) });
        transform.push({ scale: q.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) });
        transform.push({ rotate: q.interpolate({ inputRange: [0, 1], outputRange: [`${f.rot || 0}deg`, '0deg'] }) });
        const fy = q.interpolate({ inputRange: [0, 1], outputRange: [f.y || 0, 0] });
        ty = ty ? Animated.add(ty, fy) : fy;
      }
    }
    if (tx) transform.unshift({ translateX: tx });
    if (ty) transform.unshift({ translateY: ty });
    return { transform, ...(opacity ? { opacity } : null) };
  }, [m && m.scrollY, m && m.vh, m && m.reduced, m && m.wide, m && m.scale, s.top, s.h, s.pin && s.pin.start, s.pin && s.pin.len, speed, mode, travel, driftX, enter, at, delay, from && from.x, from && from.y, from && from.rot]);

  if (!animated) return <div style={{ ...wrap, pointerEvents, ...style }}>{children}</div>;
  return <Animated.View pointerEvents={pointerEvents} style={[wrap, style, animated]}>{children}</Animated.View>;
}
