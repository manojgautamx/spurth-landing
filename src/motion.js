// One depth system for all scroll motion on the page.
//
// Every moving piece of artwork gets a depth. A deeper layer (far) travels a short
// distance while its section crosses the window, a nearer one (near) travels
// further, so the layers slide past each other. Text and buttons never move.
//
//   far 0.15   background shapes and lines
//   back 0.35  large illustrations behind the content
//   mid 0.6    faces, labels, photos
//   near 0.85  phones and cards
//
// Travel is `speed x MAX_TRAVEL` pixels either side of the piece's drawn position:
// 120 px on desktop, 48 px on phones. Only transform and opacity change. A piece
// sits exactly where the design draws it when its section is centred in the window.
//
// It all hangs off the page's one scroll offset (an Animated.Value). The sections'
// positions are known from the design (they are stacked at fixed offsets), so there
// is nothing to measure and no per-element scroll listener.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Animated, Dimensions } from 'react-native';

export const DEPTH = { far: 0.15, back: 0.35, mid: 0.6, near: 0.85 };
export const MAX_TRAVEL = { wide: 120, narrow: 48 };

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
// { top, h }: where the current section sits on the page, in screen pixels.
export const SectionContext = createContext({ top: 0, h: 0 });

// Positions a piece of art (box in the design's pixels) and moves it with the scroll.
//   speed    a depth name or a number
//   mode     'cross' (default) the piece is on its mark when the section is centred in
//            the window; 'exit' it is on its mark at the top of the page (the hero)
//   travel   multiplier on the depth's travel
//   driftX   sideways travel at the end of the range (design px)
//   enter    'pop' (fade + grow), 'rise' (fade + slide up), 'converge' (slide in from
//            `from`), played once as the section arrives
//   delay    pushes the entrance later, in scroll pixels
export function Depth({ box, speed = 'mid', mode = 'cross', travel = 1, driftX = 0, enter, from, delay = 0, children, pointerEvents = 'none', style }) {
  const m = useContext(MotionContext);
  const s = useContext(SectionContext);
  const wrap = { position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h };

  const animated = useMemo(() => {
    if (!m || m.reduced) return null;
    const { scrollY, vh, wide, scale } = m;
    const k = (typeof speed === 'number' ? speed : DEPTH[speed]) * MAX_TRAVEL[wide ? 'wide' : 'narrow'] * travel / scale;
    const range = mode === 'exit' ? [s.top, s.top + s.h] : [s.top - vh, s.top + s.h];
    const clamp = { extrapolate: 'clamp' };
    let ty = k ? scrollY.interpolate({ inputRange: range, outputRange: mode === 'exit' ? [0, -k] : [k, -k], ...clamp }) : null;
    const tx = driftX ? scrollY.interpolate({ inputRange: range, outputRange: mode === 'exit' ? [0, driftX] : [-driftX, driftX], ...clamp }) : null;

    const transform = [];
    let opacity = null;
    if (enter) {
      const start = s.top - vh * 0.95 + delay;
      const p = scrollY.interpolate({ inputRange: [start, start + vh * 0.45], outputRange: [0, 1], ...clamp });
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
      }
    }
    if (tx) transform.unshift({ translateX: tx });
    if (ty) transform.unshift({ translateY: ty });
    return { transform, ...(opacity ? { opacity } : null) };
  }, [m && m.scrollY, m && m.vh, m && m.reduced, m && m.wide, m && m.scale, s.top, s.h, speed, mode, travel, driftX, enter, delay, from && from.x, from && from.y]);

  if (!animated) return <div style={{ ...wrap, pointerEvents, ...style }}>{children}</div>;
  return <Animated.View pointerEvents={pointerEvents} style={[wrap, style, animated]}>{children}</Animated.View>;
}
