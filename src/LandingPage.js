// Spurth's marketing page, "coming soon" edition.
//
// Copied from the main app's LandingScreen. The product is not live, so this
// build has no way into it: no Log in / Sign Up, no "Explore"/"Create"
// buttons, no blog (which needed the API), and no testimonials (nobody has
// used it yet). "Coming soon" is said in plain type, in the headline and the
// closing box, not as a button or badge. Nothing here talks to a backend.
//
// Implements the "Spurth Landing.dc.html" design pulled from claude.ai/design
// (project 1abe1348-be64-4b4c-bb5e-36bd5820242e). That file's <image-slot>
// placeholders were never filled with real photos (.image-slots.state.json
// was empty), so every photo below is a specific, individually-searched and
// verified Unsplash image chosen to match its spot's actual caption/keyword
// (PHOTO_IDS) — not source.unsplash.com's keyword-redirect (deprecated,
// 503s since 2023), and not a keyword hashed into a small generic pool
// either, since that could land any photo on any keyword. The line-art
// illustrations (character.png, placeholder.png, the SVG map) are untouched
// — only the photographic images were sourced this way.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Animated, Easing, Dimensions, useWindowDimensions } from 'react-native';
import Svg, { Rect, Path, G, Line } from 'react-native-svg';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';
import { Fonts } from './theme/fonts';
import { useIsWideWeb } from './responsive';
import { MAP_SIZE, VIEWS, placeInView, metersToUnits, loadMapPaths } from './kathmanduMap';
import { ReshareCard, FindMateCard } from './GoWithCards';

const LOGO_RATIO = 1862 / 489;
function Logo({ height = 28 }) {
  return (
    <Image
      source={require('./assets/logotext.png')}
      style={{ height, width: height * LOGO_RATIO }}
      resizeMode="contain"
    />
  );
}

const ACCENT = '#6C5CE7';
const TEAL = '#90E7E2'; // secondary accent — used sparingly, alongside ACCENT not instead of it
const BG = '#0A0A0C';
const SURFACE = '#121216';
const RAISE = '#17171D';
const LINE = 'rgba(255,255,255,0.09)';
const MUTE = '#8C8C97';

// Each key is hand-picked (searched + verified individually, not hashed
// out of a generic pool) so every spot on the page actually shows what its
// caption says — the previous keyword-hash-into-a-small-pool approach could
// land any photo on any keyword as long as the hash landed on the same
// bucket.
const PHOTO_IDS = {
  storyNearby: '1723655212285-3f16050a783d',       // people walking a city street
  storyPeople: '1582298538104-fe2e74c27f59',        // friends laughing together
  storyMakeItHappen: '1758653003886-a70e78de253d',  // friends jumping/celebrating outdoors
  catSports: '1606925797300-0b35e9d1794e',          // futsal
  catAdventure: '1663524963924-4d84fd7204b5',       // hiking a mountain trail
  catGaming: '1598550476439-6847785fcea6',          // gaming desk, dual monitors
  catArts: '1595351298020-038700609878',            // pottery wheel
  catLifestyle: '1758272133395-b0f83eb6f554',       // rooftop gathering, city view
  catTech: '1631350397792-8e0c2de5b637',            // hackathon / coding together
  statement: '1496275068113-fff8c90750d1',          // group silhouetted walking at golden hour
  catEducation: '1758270705518-b61b40527e76',       // students collaborating around a laptop
};

const photo = (key, w = 800, h = 600) =>
  `https://images.unsplash.com/photo-${PHOTO_IDS[key]}?w=${w}&h=${h}&fit=crop&q=80`;

const STORY_STEPS = [
  { n: '01', title: 'Find something nearby', body: "Open the app, see what's actually happening within walking distance today.", img: photo('storyNearby', 900, 700) },
  { n: '02', title: 'Find your people', body: "See who's going and what they're into before you commit. No cold rooms.", img: photo('storyPeople', 900, 700) },
  { n: '03', title: 'Make it happen', body: 'Show up, do the thing, then post it back so the next person finds it.', img: photo('storyMakeItHappen', 900, 700) },
];

const CATEGORIES = {
  // The app's "148 activities" / "62 activities" counts are gone: nothing is
  // live yet, so a count on this page would be a made-up number.
  sports: { label: 'Sports', sub: 'Futsal, climbing, laps', img: photo('catSports', 900, 800) },
  adventure: { label: 'Adventure', img: photo('catAdventure', 700, 400) },
  gaming: { label: 'Gaming', img: photo('catGaming', 500, 400) },
  arts: { label: 'Arts', img: photo('catArts', 500, 400) },
  lifestyle: { label: 'Lifestyle', img: photo('catLifestyle', 500, 400) },
  tech: { label: 'Tech', sub: 'Build nights, demo evenings, repair cafés', img: photo('catTech', 900, 400) },
  education: { label: 'Education', sub: 'Study rooms, language swaps, weekend workshops.', img: photo('catEducation', 700, 400) },
};

// The map is central Kathmandu (real streets from OpenStreetMap), and these are
// things people there really do, in the places they do them. Coordinates were
// checked against the same map data.
// Map colours: neutral greys that step up with road size, a muted blue for the
// rivers and a barely-there green for parks. No brand purple on the map.
const MAP = {
  land: '#0E0E11',
  park: '#122019',
  water: '#10222B',
  river: '#1F4B5E',
  apron: '#17171B',
  minor: '#25252B',
  tertiary: '#33333B',
  secondary: '#44444E',
  primary: '#5A5A66',
};
// Dark halo behind map type so it reads over streets without a box.
const MAP_HALO = '0 0 3px #0E0E11, 0 0 6px #0E0E11, 0 0 10px #0E0E11';
const NEARBY = [
  { activity: 'Sunrise climb', place: 'Swayambhu', lat: 27.7149, lon: 85.2904 },
  // House of Music, the live-music bar in Thamel (OSM: 27.7174, 85.3132).
  { activity: 'Concert', place: 'Thamel', lat: 27.7174, lon: 85.3132 },
  { activity: 'Heritage walk', place: 'Basantapur', lat: 27.7043, lon: 85.3066 },
  { activity: 'Morning run', place: 'Tundikhel', lat: 27.7001, lon: 85.315 },
  // "Manoranjan Park and Badminton Court", a named badminton pitch in OSM.
  { activity: 'Badminton session', place: 'Manoranjan Park', lat: 27.6968, lon: 85.3297 },
  { activity: 'Futsal', place: 'Baneshwor', lat: 27.6896, lon: 85.3356 },
  { activity: 'Evening kora', place: 'Boudha', lat: 27.7214, lon: 85.362 },
];
// Quiet orientation labels, no activity attached.
const MAP_LABELS = [
  { text: 'PASHUPATI', lat: 27.7109, lon: 85.3487 },
  { text: 'AIRPORT', lat: 27.6966, lon: 85.3591 },
  { text: 'Bagmati', lat: 27.6893, lon: 85.3015, river: true },
  { text: 'Bishnumati', lat: 27.7122, lon: 85.3035, river: true },
];

const GO_WITH_POINTS = [
  { title: 'Reshare it with a note', body: "Pick any activity you want to go to. Say how many people you'd like with you, up to five, and where to meet before." },
  { title: 'Join someone instead', body: 'People looking for company show up in the Go With feed. Join them and you both get a spot in the event.' },
  { title: 'Post it afterwards', body: "When it's over, share photos and a few words, linked back to the activity so the next person can see how it went." },
];

const FAQS = [
  { q: 'Is Spurth free to use?', a: "Finding, joining and hosting activities is free. If a host charges for a venue or gear, it's shown before you join." },
  { q: 'Do I have to know someone to join?', a: "No. Most people turn up on their own, and you can see who else is going first." },
  { q: 'Is my exact location shared?', a: 'No. Spurth uses an approximate area to sort by distance. The meeting point is only shown to people who have joined.' },
  { q: 'Can I make my activity invite-only?', a: 'Yes. People you invite get straight in. Everyone else asks to join and you approve them.' },
  { q: 'What if I need to cancel?', a: "Hosts can reschedule or cancel from the activity page. Everyone who joined is told straight away." },
  { q: 'Can I report something that seems off?', a: "Every activity and profile has a report option. Our team reviews it, so one bad-faith report can't take something down." },
];

// `id` is for the nav's scroll-to links. scrollMarginTop keeps the sticky nav
// from covering the top of the section it scrolls to.
function Section({ children, style, id }) {
  return <View id={id} style={[styles.section, id && styles.sectionAnchor, style]}>{children}</View>;
}

function goTo(id, reduced) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

// A real anchor (not Text) so it's a link for keyboard and crawlers; the click
// scrolls the page's own scroll container smoothly instead of jumping.
function NavLink({ to, label, reduced, style }) {
  return (
    <a
      href={`#${to}`}
      className="link"
      style={style || navAnchor}
      onClick={(e) => { e.preventDefault(); goTo(to, reduced); }}
    >
      {label}
    </a>
  );
}

function CategoryCard({ item, style, big, scrollY, scrollOffsetRef, reduced, index = 0, from = 'up', distance = 46, rotateFrom = 0 }) {
  return (
    <Reveal
      scrollY={scrollY}
      scrollOffsetRef={scrollOffsetRef}
      reduced={reduced}
      from={from}
      distance={distance}
      rotateFrom={rotateFrom}
      delay={index * 26}
      style={style}
      innerStyle={[styles.catCard, StyleSheet.absoluteFillObject]}
    >
      <Image source={{ uri: item.img }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(6,6,8,0.05)', 'rgba(6,6,8,0.88)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.catCardLabel}>
        <Text style={[styles.catCardTitle, big && { fontSize: 34 }]}>{item.label}</Text>
        {item.sub ? <Text style={styles.catCardSub}>{item.sub}</Text> : null}
      </View>
    </Reveal>
  );
}

function useViewportHeight() {
  const [h, setH] = useState(() => Dimensions.get('window').height);
  useEffect(() => {
    const sub = Dimensions.addEventListener('change', ({ window }) => setH(window.height));
    return () => sub?.remove?.();
  }, []);
  return h;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener ? mq.addEventListener('change', onChange) : mq.addListener(onChange);
    return () => (mq.removeEventListener ? mq.removeEventListener('change', onChange) : mq.removeListener(onChange));
  }, []);
  return reduced;
}

// Measures an element's absolute document position once, so scroll-tied
// animations can compute "how far until this enters/leaves the viewport"
// purely from the live scrollY value (Animated has no synchronous read,
// hence the scrollOffsetRef mirror kept alongside scrollY).
function useScrollTop(scrollOffsetRef) {
  const ref = useRef(null);
  const [top, setTop] = useState(null);
  useEffect(() => {
    const id = setTimeout(() => {
      if (ref.current && ref.current.measureInWindow) {
        ref.current.measureInWindow((x, y) => setTop(y + (scrollOffsetRef.current || 0)));
      }
    }, 50);
    return () => clearTimeout(id);
  }, []);
  return [ref, top];
}

// Resolves a scroll-progress Animated value (0→1, or null before it's
// measured) to a concrete style value, collapsing to the resting value
// immediately when reduced-motion is on instead of animating to it.
function settle(progress, reduced, from, to) {
  if (reduced) return to;
  if (progress == null) return from;
  return progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
}
function settleDeg(progress, reduced, fromDeg, toDeg) {
  if (reduced) return `${toDeg}deg`;
  if (progress == null) return `${fromDeg}deg`;
  return progress.interpolate({ inputRange: [0, 1], outputRange: [`${fromDeg}deg`, `${toDeg}deg`] });
}

// Generic scroll-progress entrance: children ease in (opacity, a slide from
// one direction, a slight scale, an optional rotation settling to its final
// resting angle) as the page scrolls them into view. Tied continuously to
// scrollY rather than firing once, so it reads as physical motion instead
// of a triggered CSS animation. Outer plain View holds the measurement ref
// and the caller's sizing (so flex/height layout is untouched); inner
// Animated.View carries the actual motion.
function Reveal({ children, scrollY, scrollOffsetRef, reduced, style, innerStyle, from = 'up', distance = 46, delay = 0, rotateFrom = 0, rotateTo = 0 }) {
  const viewportH = useViewportHeight();
  const [ref, top] = useScrollTop(scrollOffsetRef);

  // Reveal window is anchored to when the element is actually entering the
  // viewport (top edge ~90% down the screen) and finishes well before it
  // would need to scroll back out the top, so nothing sits blank waiting
  // for a scroll position it'll never comfortably reach. `delay` staggers
  // siblings but is capped relative to viewport height so a long index
  // list can never push the reveal past the visible window.
  const safeDelay = Math.min(delay, viewportH * 0.2);
  const progress = (reduced || top == null) ? null : scrollY.interpolate({
    inputRange: [top - viewportH * 0.92 + safeDelay, top - viewportH * 0.58 + safeDelay],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const axisKey = from === 'left' || from === 'right' ? 'translateX' : 'translateY';
  const fromVal = from === 'left' ? -distance : from === 'right' ? distance : from === 'down' ? -distance : distance;

  return (
    <View ref={ref} style={style}>
      <Animated.View
        style={[innerStyle, {
          opacity: settle(progress, reduced, 0, 1),
          transform: [
            { [axisKey]: settle(progress, reduced, fromVal, 0) },
            { scale: settle(progress, reduced, 0.94, 1) },
            { rotate: settleDeg(progress, reduced, rotateFrom, rotateTo) },
          ],
        }]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

// Ties an image's vertical offset to page scroll position for a subtle
// parallax effect — the image is oversized within an overflow:hidden box so
// the drift never reveals an edge.
function ParallaxPhoto({ uri, height, scrollY, scrollOffsetRef, amount = 36, style }) {
  const [ref, top] = useScrollTop(scrollOffsetRef);

  const translateY = top == null
    ? 0
    : scrollY.interpolate({
        inputRange: [top - 700, top + height + 700],
        outputRange: [-amount, amount],
        extrapolate: 'clamp',
      });

  return (
    <View ref={ref} style={[{ height, borderRadius: 24, overflow: 'hidden', backgroundColor: RAISE }, style]}>
      <Animated.Image
        source={{ uri }}
        resizeMode="cover"
        style={{ position: 'absolute', left: 0, right: 0, top: -amount, height: height + amount * 2, transform: [{ translateY }] }}
      />
    </View>
  );
}

// True once the page has scrolled to within `distance` px of `top` (and stays
// true). Used to fetch the map's street data just before it is needed.
function useNearScroll(scrollY, scrollOffsetRef, top, distance) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || top == null) return undefined;
    if ((scrollOffsetRef.current || 0) + distance > top) { setNear(true); return undefined; }
    const id = scrollY.addListener(({ value }) => { if (value + distance > top) setNear(true); });
    return () => scrollY.removeListener(id);
  }, [near, top, distance]);
  return near;
}

// Drifts its child against the scroll (down the page it moves up for a
// positive `amount`, or the other way for a negative one) so two neighbouring
// phones slide past each other instead of moving as one block.
function Drift({ children, scrollY, scrollOffsetRef, reduced, amount = 24 }) {
  const viewportH = useViewportHeight();
  const [ref, top] = useScrollTop(scrollOffsetRef);
  const translateY = (reduced || top == null || amount === 0)
    ? 0
    : scrollY.interpolate({ inputRange: [top - viewportH, top + 700], outputRange: [amount, -amount], extrapolate: 'clamp' });
  return (
    <View ref={ref}>
      <Animated.View style={{ transform: [{ translateY }] }}>{children}</Animated.View>
    </View>
  );
}

// The character floats free with no background panel: a continuous gentle
// up-down bob (loops forever) suggests flight, layered
// on top of the one-time scroll entrance passed in via `style`.
function FlyingCharacter({ style, reduced, imgStyle }) {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduced]);
  const bobY = bob.interpolate({ inputRange: [0, 1], outputRange: [10, -10] });

  return (
    <Animated.View style={{ opacity: style.opacity, transform: [...style.transform, { translateY: bobY }] }}>
      <Image source={require('./assets/character.png')} style={imgStyle} resizeMode="contain" />
    </Animated.View>
  );
}

// Hero side illustration: a loose scatter of individual head line-arts
// (src/assets/headslanding/) instead of one grouped illustration. Each head
// gets its own gentle bob — own duration and a staggered start delay — so
// the cloud reads as loosely alive rather than one synchronized unit.
const HEAD_ASSETS = [
  require('./assets/headslanding/Asset 1.png'),
  require('./assets/headslanding/Asset 2.png'),
  require('./assets/headslanding/Asset 3.png'),
  require('./assets/headslanding/Asset 4.png'),
  require('./assets/headslanding/Asset 5.png'),
  require('./assets/headslanding/Asset 6.png'),
  require('./assets/headslanding/Asset 7.png'),
  require('./assets/headslanding/Asset 8.png'),
  require('./assets/headslanding/Asset 9.png'),
  require('./assets/headslanding/Asset 10.png'),
  require('./assets/headslanding/Asset 11.png'),
];

// left/top are pixel coordinates within the HEAD_SCATTER_W x
// HEAD_SCATTER_H scatter container (not percentages) so the connector
// lines below can share the exact same coordinate space as the heads
// instead of re-deriving it. size is each head's display width;
// aspectRatio comes from its real asset dimensions so none of them stretch.
const HEAD_SCATTER_W = 460;
const HEAD_SCATTER_H = 380;
const HEAD_LAYOUT = [
  { left: 69,  top: 76,  size: 62, aspectRatio: 73 / 83 },
  { left: 170, top: 72,  size: 60, aspectRatio: 67 / 84 },
  { left: 28,  top: 186, size: 52, aspectRatio: 55 / 62 },
  { left: 106, top: 175, size: 68, aspectRatio: 90 / 70 },
  { left: 262, top: 141, size: 62, aspectRatio: 74 / 84 },
  { left: 340, top: 152, size: 60, aspectRatio: 73 / 79 },
  { left: 170, top: 228, size: 66, aspectRatio: 82 / 75 },
  { left: 294, top: 247, size: 64, aspectRatio: 77 / 57 },
  { left: 55,  top: 330, size: 66, aspectRatio: 82 / 79 },
  { left: 138, top: 338, size: 58, aspectRatio: 66 / 79 },
  { left: 225, top: 312, size: 64, aspectRatio: 77 / 80 },
];

// Which heads get a connecting line drawn between them — sparse on
// purpose (a handful of links, not a fully-connected mesh) so it reads as
// "some of these people know each other" rather than a dense web.
const HEAD_LINKS = [
  [0, 1], [0, 3], [1, 4], [2, 3], [3, 6], [4, 6], [5, 6], [5, 7], [6, 8], [8, 10], [9, 10],
];

function headCenter(layout) {
  return { x: layout.left + layout.size / 2, y: layout.top + (layout.size / layout.aspectRatio) / 2 };
}

function FloatingHead({ source, layout, reduced, duration, delay }) {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return;
    let loop;
    const id = setTimeout(() => {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(bob, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(bob, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
      loop.start();
    }, delay);
    return () => { clearTimeout(id); loop?.stop(); };
  }, [reduced]);
  const translateY = reduced ? 0 : bob.interpolate({ inputRange: [0, 1], outputRange: [7, -7] });

  return (
    <Animated.Image
      source={source}
      resizeMode="contain"
      style={{
        position: 'absolute',
        left: layout.left,
        top: layout.top,
        width: layout.size,
        aspectRatio: layout.aspectRatio,
        transform: [{ translateY }],
      }}
    />
  );
}

function HeadsCloud({ style, reduced }) {
  return (
    <Animated.View style={style}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${HEAD_SCATTER_W} ${HEAD_SCATTER_H}`} style={StyleSheet.absoluteFillObject}>
        {HEAD_LINKS.map(([a, b], i) => {
          const p1 = headCenter(HEAD_LAYOUT[a]);
          const p2 = headCenter(HEAD_LAYOUT[b]);
          return (
            <Line
              key={i}
              x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
              stroke="rgba(197,189,255,0.35)"
              strokeWidth={1.3}
            />
          );
        })}
      </Svg>
      {HEAD_LAYOUT.map((layout, i) => (
        <FloatingHead
          key={i}
          source={HEAD_ASSETS[i]}
          layout={layout}
          reduced={reduced}
          duration={1500 + (i % 5) * 220}
          delay={i * 170}
        />
      ))}
    </Animated.View>
  );
}

// Central Kathmandu, drawn from real OpenStreetMap streets, rivers and parks
// (src/kathmanduMapPaths.js, loaded as its own chunk). Activities and labels
// are placed by real latitude/longitude, so the same data serves the wide crop
// (Swayambhu to Boudha) and the phone crop (Thamel to Tundikhel and Anamnagar).
//
// Kept plain on purpose: neutral greys for streets, one muted blue for the
// rivers, a white dot per activity, and type with a dark halo instead of boxes.
// No glow, no pulse, no colour wash.
function KathmanduMap({ isWide, near, mapRef, mapRiseStyle, mapDotStyle }) {
  const view = isWide ? VIEWS.wide : VIEWS.narrow;
  // The street geometry is its own chunk; fetch it once the map is near.
  const [paths, setPaths] = useState(null);
  useEffect(() => {
    if (near && !paths) loadMapPaths().then(setPaths).catch((e) => console.warn('Kathmandu map data did not load', e));
  }, [near]);
  const inside = (p) => p.left > 3 && p.left < 97 && p.top > 4 && p.top < 96;

  // Left to right, so the dots appear as a sweep across the city.
  const items = NEARBY
    .map((p) => ({ ...p, ...placeInView(view, p.lat, p.lon) }))
    .filter(inside)
    .sort((a, b) => a.left - b.left);
  const labels = MAP_LABELS
    .map((p) => ({ ...p, ...placeInView(view, p.lat, p.lon) }))
    .filter(inside);
  // Measured, so the scale bar is exactly 1 km wide at whatever width the box renders.
  const [boxW, setBoxW] = useState(0);
  const kmPx = (metersToUnits(1000) / view.w) * boxW;

  return (
    <View
      ref={mapRef}
      onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}
      style={[styles.mapBox, { aspectRatio: view.w / view.h }]}
    >
      <Animated.View style={[StyleSheet.absoluteFillObject, mapRiseStyle]}>
        <Svg
          width="100%" height="100%"
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          preserveAspectRatio="xMidYMid slice"
          style={StyleSheet.absoluteFillObject}
        >
          <Rect x={0} y={0} width={MAP_SIZE.width} height={MAP_SIZE.height} fill={MAP.land} />
          {/* Land first, then water, then streets from smallest to largest. */}
          {paths && (
            <>
            <Path d={paths.grass} fill={MAP.park} />
            <Path d={paths.wood} fill={MAP.park} />
            <Path d={paths.pitch} fill={MAP.park} />
            <Path d={paths.apron} fill={MAP.apron} />
            <Path d={paths.water} fill={MAP.water} />
            <G stroke={MAP.river} strokeLinecap="round" strokeLinejoin="round" fill="none">
              <Path d={paths.stream} strokeWidth={1.2} />
              <Path d={paths.river} strokeWidth={3.2} />
            </G>
            <G strokeLinecap="round" strokeLinejoin="round" fill="none">
              <Path d={paths.minor} stroke={MAP.minor} strokeWidth={0.9} />
              <Path d={paths.taxiway} stroke={MAP.tertiary} strokeWidth={2.4} />
              <Path d={paths.runway} stroke={MAP.secondary} strokeWidth={6} />
              <Path d={paths.tertiary} stroke={MAP.tertiary} strokeWidth={1.5} />
              <Path d={paths.secondary} stroke={MAP.secondary} strokeWidth={2.2} />
              <Path d={paths.primary} stroke={MAP.primary} strokeWidth={3} />
              <Path d={paths.motorway} stroke={MAP.primary} strokeWidth={3.6} />
            </G>
            </>
          )}
        </Svg>

        {labels.map((p) => (
          <Text
            key={p.text}
            pointerEvents="none"
            style={[styles.mapPlaceLabel, p.river && styles.mapRiverLabel, { left: `${p.left}%`, top: `${p.top}%` }]}
          >
            {p.text}
          </Text>
        ))}

        {/* Each activity appears in turn, left to right. */}
        {items.map((p, i) => {
          // Put the label on whichever side of the dot has room for it.
          const w = boxW || (isWide ? 1200 : 350);
          const labelW = Math.max(p.activity.length * 7.4, p.place.length * 6.2) + 10;
          const flip = (p.left / 100) * w + 14 + labelW > w - 8;
          const step = mapDotStyle(i);
          return (
            <React.Fragment key={p.activity}>
              <Animated.View
                pointerEvents="none"
                style={[styles.mapDot, { left: `${p.left}%`, top: `${p.top}%` }, step]}
              />
              {/* Type only fades: scaling text up from small looks cheap. */}
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.mapLabel,
                  flip
                    ? { right: `${100 - p.left}%`, marginRight: 13, alignItems: 'flex-end' }
                    : { left: `${p.left}%`, marginLeft: 13, alignItems: 'flex-start' },
                  { top: `${p.top}%`, opacity: step.opacity },
                ]}
              >
                <Text style={styles.mapLabelText} numberOfLines={1}>{p.activity}</Text>
                <Text style={styles.mapLabelPlace} numberOfLines={1}>{p.place}</Text>
              </Animated.View>
            </React.Fragment>
          );
        })}

        {/* Scale bar and the credit OpenStreetMap's licence requires. */}
        <View style={styles.mapScale} pointerEvents="none">
          <Text style={styles.mapScaleText}>1 km</Text>
          <View style={[styles.mapScaleBar, { width: Math.max(kmPx, 8) }]} />
        </View>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="link"
          style={mapCredit}
        >
          © OpenStreetMap contributors
        </a>
      </Animated.View>
    </View>
  );
}

function FaqItem({ f, open, onPress, isWide }) {
  const anim = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: open ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [open]);
  return (
    <TouchableOpacity
      style={[styles.faqItem, isWide && { width: '48%' }]}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View style={styles.faqHeader}>
        <Text style={styles.faqQ}>{f.q}</Text>
        <Ionicons name={open ? 'remove' : 'add'} size={20} color={ACCENT} />
      </View>
      {/* Always mounted — closed state collapses it to zero height instead
          of unmounting it, so the answer is identically invisible to a
          sighted user either way, but stays in the DOM for a crawler (or
          the Landing prerender step, which never clicks a question) that
          only ever sees the page's default, all-collapsed state. */}
      <View style={{ height: open ? undefined : 0, overflow: 'hidden' }}>
        <Animated.Text
          style={[styles.faqA, { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}
        >
          {f.a}
        </Animated.Text>
      </View>
    </TouchableOpacity>
  );
}

export default function LandingPage() {
  const isWide = useIsWideWeb();
  // Syne at 800 is wide (about 12 em for "Find something"), so headline sizes are
  // picked to fit. On a phone they follow the screen width, so the widest line
  // still fits at 320 px as well as at 430.
  const { width: winW } = useWindowDimensions();
  const avail = Math.max(240, winW - 40);
  const head = (size) => ({ fontSize: size, lineHeight: Math.round(size * 1.12) });
  const heroHead = head(isWide ? 52 : Math.min(34, Math.floor(avail / 10.9)));
  const h2Head = head(isWide ? 44 : Math.min(28, Math.floor(avail / 10.4)));
  const statementHead = head(isWide ? 60 : Math.min(32, Math.floor(avail / 11)));
  const finalHead = head(isWide ? 46 : Math.min(30, Math.floor((avail - 40) / 13.1)));
  // Phone hero illustration: the 460 px wide scatter, scaled to fit the screen.
  const headScale = Math.min(1, avail / HEAD_SCATTER_W);
  const [openFaq, setOpenFaq] = useState(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollOffsetRef = useRef(0);
  const reduced = usePrefersReducedMotion();
  const viewportH = useViewportHeight();

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: true, listener: (e) => { scrollOffsetRef.current = e.nativeEvent.contentOffset.y; } }
  );

  // Hero — headline stays put; everything around it drifts at its own speed
  // as the user leaves the top of the page, so it reads as layered rather
  // than flat. Always defined (no measurement lag) since it's driven off
  // raw scrollY, and the hero is always at the top of the document.
  const heroLeadStyle = reduced ? null : {
    transform: [{ translateY: scrollY.interpolate({ inputRange: [0, 700], outputRange: [0, 22], extrapolate: 'clamp' }) }],
  };
  const heroImgStyle = reduced ? null : {
    opacity: scrollY.interpolate({ inputRange: [0, 500, 750], outputRange: [1, 1, 0.55], extrapolate: 'clamp' }),
    transform: [
      { translateY: scrollY.interpolate({ inputRange: [0, 700], outputRange: [0, -60], extrapolate: 'clamp' }) },
      { scale: scrollY.interpolate({ inputRange: [0, 700], outputRange: [1, 0.92], extrapolate: 'clamp' }) },
    ],
  };

  // Statement banner — cinematic: the image slowly de-zooms as it crosses
  // the viewport, the overlay lightens, the line settles up slightly.
  const [stmtRef, stmtTop] = useScrollTop(scrollOffsetRef);
  const stmtHeight = isWide ? 460 : 320;
  const stmtProgress = (reduced || stmtTop == null) ? null : scrollY.interpolate({
    inputRange: [stmtTop - viewportH, stmtTop + stmtHeight * 0.6],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const stmtImgScale = settle(stmtProgress, reduced, 1.18, 1);
  const stmtOverlayOpacity = settle(stmtProgress, reduced, 1, 0.78);
  const stmtTextTranslate = settle(stmtProgress, reduced, 26, -6);

  // Nearby map — rises into place, then its ambient "something's
  // happening" dots light up one after another instead of all at once.
  const [mapRef, mapTop] = useScrollTop(scrollOffsetRef);
  const mapNear = useNearScroll(scrollY, scrollOffsetRef, mapTop, viewportH * 2.5);
  const mapProgress = (reduced || mapTop == null) ? null : scrollY.interpolate({
    inputRange: [mapTop - viewportH * 0.75, mapTop - viewportH * 0.3],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const mapRiseStyle = { opacity: settle(mapProgress, reduced, 0, 1), transform: [{ translateY: settle(mapProgress, reduced, 46, 0) }] };
  const mapDotStyle = (i) => {
    const d = i * 0.1; // 7 dots must all finish inside the 0-1 range
    if (reduced) return { opacity: 1, transform: [{ scale: 1 }] };
    if (mapProgress == null) return { opacity: 0, transform: [{ scale: 0.4 }] };
    const o = mapProgress.interpolate({ inputRange: [d, Math.min(1, d + 0.35)], outputRange: [0, 1], extrapolate: 'clamp' });
    return { opacity: o, transform: [{ scale: o.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] };
  };

  // Create — one-time entrance the first time the character scrolls into
  // view (flies in from the left with a little cape-flutter rotation);
  // FlyingCharacter layers its own continuous bob on top of this. The
  // headline and CTA rise in underneath it.
  const [createRef, createTop] = useScrollTop(scrollOffsetRef);
  const createProgress = (reduced || createTop == null) ? null : scrollY.interpolate({
    inputRange: [createTop - viewportH * 0.8, createTop - viewportH * 0.35],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const charStyle = {
    opacity: settle(createProgress, reduced, 0, 1),
    transform: [
      { translateX: settle(createProgress, reduced, -90, 0) },
      { rotate: settleDeg(createProgress, reduced, -5, 0) },
      { scale: settle(createProgress, reduced, 0.9, 1) },
    ],
  };
  const bodyStyle = {
    opacity: settle(createProgress, reduced, 0, 1),
    transform: [{ translateY: settle(createProgress, reduced, 24, 0) }],
  };
  // Final CTA — the illustration settles in from a slight scale as the line
  // and button land after it. Purely viewport-based (not tied to the card's
  // own height) so it finishes resolving while the card is still
  // comfortably on screen — the card used to be a fixed-height full-bleed
  // image box (600/340) and this window was tuned against that; now it's a
  // compact content-sized card, so anchoring to the old height meant the
  // reveal never actually reached 1 until scrolled well past it.
  const [finalRef, finalTop] = useScrollTop(scrollOffsetRef);
  const finalProgress = (reduced || finalTop == null) ? null : scrollY.interpolate({
    inputRange: [finalTop - viewportH * 0.85, finalTop - viewportH * 0.4],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const finalIllusStyle = {
    opacity: settle(finalProgress, reduced, 0, 1),
    transform: [{ scale: settle(finalProgress, reduced, 0.88, 1) }],
  };
  const finalTextOpacity = settle(finalProgress, reduced, 0, 1);
  const finalTextTranslate = settle(finalProgress, reduced, 22, 0);
  const finalBtnOpacity = reduced ? 1 : (finalProgress == null ? 0 : finalProgress.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1], extrapolate: 'clamp' }));
  const finalBtnTranslate = reduced ? 0 : (finalProgress == null ? 14 : finalProgress.interpolate({ inputRange: [0.4, 1], outputRange: [14, 0], extrapolate: 'clamp' }));

  return (
    <Animated.ScrollView
      style={styles.root}
      contentContainerStyle={styles.rootContent}
      showsVerticalScrollIndicator={false}
      onScroll={handleScroll}
      scrollEventThrottle={16}
    >
      {/* NAV */}
      <View style={styles.nav}>
        <Section style={styles.navInner}>
          <View style={styles.navBrand}>
            <Logo height={26} />
          </View>
          {isWide && (
            <View style={styles.navLinks}>
              <NavLink to="activities" label="Activities" reduced={reduced} />
              <NavLink to="story" label="How it works" reduced={reduced} />
              <NavLink to="go-with" label="Go with" reduced={reduced} />
              <NavLink to="nearby" label="Nearby" reduced={reduced} />
            </View>
          )}
        </Section>
      </View>

      {/* HERO */}
      <Section style={{ marginTop: isWide ? 72 : 40 }}>
        <View style={[styles.heroTopRow, !isWide && { flexDirection: 'column', alignItems: 'stretch', gap: 28 }]}>
          <View style={{ flex: 1, maxWidth: isWide ? 660 : undefined }}>
            <Text style={[styles.h1, heroHead]}>
              {isWide ? 'Find something' : 'Find\nsomething'}{'\n'}worth doing.{'\n'}
              <Text style={{ color: ACCENT }}>Coming soon.</Text>
            </Text>
            <Animated.Text style={[styles.lead, heroLeadStyle]}>
              Discover activities around you, meet people who are into the same things, and make plans worth sharing.
            </Animated.Text>
          </View>

          {isWide ? (
            <View style={styles.heroSideCol}>
              <HeadsCloud style={[styles.heroSideIllus, heroImgStyle]} reduced={reduced} />
            </View>
          ) : (
            // Phones: the same 460 x 380 scatter (heads are placed in pixels), shrunk
            // to the screen width. The outer box takes the scaled size in the layout;
            // the inner one is the full-size canvas scaled into its top-left corner.
            <View style={{ width: HEAD_SCATTER_W * headScale, height: HEAD_SCATTER_H * headScale, alignSelf: 'center' }}>
              <View
                style={{
                  position: 'absolute', left: 0, top: 0, width: HEAD_SCATTER_W, height: HEAD_SCATTER_H,
                  transform: [
                    { translateX: (-HEAD_SCATTER_W * (1 - headScale)) / 2 },
                    { translateY: (-HEAD_SCATTER_H * (1 - headScale)) / 2 },
                    { scale: headScale },
                  ],
                }}
              >
                <HeadsCloud style={[{ width: '100%', height: '100%' }, heroImgStyle]} reduced={reduced} />
              </View>
            </View>
          )}
        </View>
      </Section>

      {/* ACTIVITIES */}
      <Section id="activities" style={{ marginTop: isWide ? 120 : 80 }}>
        <View style={[styles.rowBetween, !isWide && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <Text style={[styles.h2, h2Head]}>Whatever you're into.</Text>
          <Text style={[styles.leadSmall, { maxWidth: 330, marginTop: isWide ? 0 : 12 }]}>
            Seven worlds, one feed. Follow the ones you care about and Spurth keeps them close.
          </Text>
        </View>

        {isWide ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <CategoryCard item={CATEGORIES.sports} big style={{ flex: 1, height: 414 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={0} from="up" distance={60} />
              <View style={{ flex: 1, gap: 14 }}>
                <CategoryCard item={CATEGORIES.adventure} style={{ height: 200 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={1} from="right" distance={50} rotateFrom={-2} />
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <CategoryCard item={CATEGORIES.gaming} style={{ flex: 1, height: 200 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={2} from="down" distance={40} rotateFrom={2} />
                  <CategoryCard item={CATEGORIES.arts} style={{ flex: 1, height: 200 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={3} from="down" distance={40} rotateFrom={-2} />
                </View>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <CategoryCard item={CATEGORIES.education} style={{ flex: 1, height: 200 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={4} from="left" distance={40} rotateFrom={1.4} />
              <CategoryCard item={CATEGORIES.lifestyle} style={{ flex: 1, height: 200 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={5} from="up" distance={36} rotateFrom={-1.5} />
              <CategoryCard item={CATEGORIES.tech} style={{ flex: 2, height: 200 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={6} from="right" distance={46} rotateFrom={1} />
            </View>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <CategoryCard item={CATEGORIES.sports} big style={{ width: '100%', height: 220 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={0} from="up" distance={40} />
            <CategoryCard item={CATEGORIES.adventure} style={{ width: '100%', height: 190 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={1} from="up" distance={36} />
            <CategoryCard item={CATEGORIES.gaming} style={{ width: '100%', height: 190 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={2} from="up" distance={36} />
            <CategoryCard item={CATEGORIES.arts} style={{ width: '100%', height: 190 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={3} from="up" distance={36} />
            <CategoryCard item={CATEGORIES.education} style={{ width: '100%', height: 190 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={4} from="up" distance={36} />
            <CategoryCard item={CATEGORIES.lifestyle} style={{ width: '100%', height: 190 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={5} from="up" distance={36} />
            <CategoryCard item={CATEGORIES.tech} style={{ width: '100%', height: 190 }} scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} index={6} from="up" distance={36} />
          </View>
        )}
      </Section>

      {/* STORY — three scroll-parallax photo sections, no fake UI */}
      <Section id="story" style={{ marginTop: isWide ? 140 : 80 }}>
        <View style={{ gap: isWide ? 60 : 44 }}>
          {STORY_STEPS.map((s) => (
            <View key={s.n} style={[styles.parallaxRow, !isWide && { flexDirection: 'column' }]}>
              <Reveal
                scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced}
                from="up" distance={22} delay={0}
                style={isWide ? { flex: 0.9 } : { width: '100%' }}
                innerStyle={styles.parallaxCopy}
              >
                <Text style={styles.storyNum}>{s.n}</Text>
                <Text style={styles.storyTitle}>{s.title}</Text>
                <Text style={styles.storyBody}>{s.body}</Text>
              </Reveal>
              <Reveal
                scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced}
                from={!isWide ? 'up' : 'right'}
                distance={isWide ? 70 : 40}
                delay={60}
                style={isWide ? { flex: 1.1, height: 360 } : { width: '100%', height: 240 }}
                innerStyle={{ flex: 1 }}
              >
                <ParallaxPhoto
                  uri={s.img}
                  height={isWide ? 360 : 240}
                  scrollY={scrollY}
                  scrollOffsetRef={scrollOffsetRef}
                  style={{ flex: 1 }}
                />
              </Reveal>
            </View>
          ))}
        </View>
      </Section>

      {/* GO WITH — reshare an activity to find someone to go with, then post
          about it afterwards. The phones are previews of the app's draft
          screens, labelled as such, and drift against the scroll. */}
      <Section id="go-with" style={{ marginTop: isWide ? 140 : 80 }}>
        <View style={[styles.goRow, !isWide && { flexDirection: 'column', gap: 48 }]}>
          <View style={[styles.goCopy, isWide && { flex: 1, minWidth: 250 }]}>
            <Reveal scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} from="up" distance={24}>
              <Text style={[styles.h2, h2Head]}>Don't go alone.</Text>
              <Text style={[styles.leadSmall, { marginTop: 14, maxWidth: 400 }]}>
                See something you want to go to? Reshare it and find someone to go with.
              </Text>
            </Reveal>
            {GO_WITH_POINTS.map((p, i) => (
              <Reveal
                key={p.title}
                scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced}
                from="up" distance={22} delay={i * 70}
                innerStyle={styles.goPoint}
              >
                <Text style={styles.goPointTitle}>{p.title}</Text>
                <Text style={styles.goPointBody}>{p.body}</Text>
              </Reveal>
            ))}
          </View>

          <View style={[styles.goCards, isWide ? { flex: 1.5, minWidth: 0 } : { width: '100%' }]}>
            <View style={[styles.goCardRow, !isWide && { flexDirection: 'column', alignItems: 'stretch', gap: 36 }]}>
              <View style={[styles.goCardCol, isWide && { flex: 1 }]}>
                <Reveal scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} from="left" distance={isWide ? 50 : 24}>
                  <Drift scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} amount={isWide ? 22 : 0}>
                    <ReshareCard />
                  </Drift>
                </Reveal>
                <Text style={styles.goCaption}>You reshare it</Text>
              </View>
              <View style={[styles.goCardCol, isWide && { flex: 1, marginTop: 72 }]}>
                <Reveal scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} from="right" distance={isWide ? 50 : 24} delay={90}>
                  <Drift scrollY={scrollY} scrollOffsetRef={scrollOffsetRef} reduced={reduced} amount={isWide ? -22 : 0}>
                    <FindMateCard />
                  </Drift>
                </Reveal>
                <Text style={styles.goCaption}>They find you</Text>
              </View>
            </View>
          </View>
        </View>
      </Section>

      {/* BRAND STATEMENT — cinematic: image de-zooms as it crosses the
          viewport rather than just fading in. */}
      <View ref={stmtRef} style={[styles.statement, { height: stmtHeight, marginTop: isWide ? 140 : 80 }]}>
        <Animated.Image
          source={{ uri: photo('statement', 1400, 700) }}
          style={[StyleSheet.absoluteFillObject, { transform: [{ scale: stmtImgScale }] }]}
          resizeMode="cover"
        />
        <Animated.View style={[StyleSheet.absoluteFillObject, { opacity: stmtOverlayOpacity }]}>
          <LinearGradient
            colors={['rgba(8,8,10,0.92)', 'rgba(8,8,10,0.3)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>
        <Animated.View style={[styles.statementInner, { transform: [{ translateY: stmtTextTranslate }] }]}>
          <Text style={[styles.statementText, statementHead]}>
            Less scrolling.{'\n'}<Text style={{ color: TEAL }}>More doing.</Text>
          </Text>
        </Animated.View>
      </View>

      {/* NEARBY */}
      <Section id="nearby" style={{ marginTop: isWide ? 140 : 80 }}>
        <View style={[styles.rowBetween, !isWide && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <View style={{ maxWidth: 900 }}>
            <Text style={[styles.h2, h2Head]}>Something is happening near you.</Text>
          </View>
        </View>

        <KathmanduMap isWide={isWide} near={mapNear} mapRef={mapRef} mapRiseStyle={mapRiseStyle} mapDotStyle={mapDotStyle} />
      </Section>

      {/* CREATE — the character floats free (no panel/box), with a
          continuous gentle bob suggesting flight, plus a one-time
          horizontal entrance the first time it scrolls into view. */}
      <Section id="create" style={{ marginTop: isWide ? 140 : 80 }}>
        <View ref={createRef}>
          <FlyingCharacter
            reduced={reduced}
            style={charStyle}
            imgStyle={{ width: isWide ? 480 : 300, aspectRatio: 3168 / 1344, alignSelf: 'center' }}
          />

          <Animated.View style={[styles.heroCharCopy, bodyStyle]}>
            <Text style={[styles.h2, styles.heroCharHeadline, h2Head]}>
              Can't find your thing?{'\n'}
              <Text style={{ color: ACCENT }}>Start it. Be the hero.</Text>
            </Text>
          </Animated.View>
        </View>
      </Section>

      {/* FAQ */}
      <Section style={{ marginTop: isWide ? 140 : 80 }}>
        <Text style={[styles.h2, h2Head, { marginBottom: 32 }]}>Questions</Text>
        <View style={[styles.faqGrid, !isWide && { flexDirection: 'column' }]}>
          {FAQS.map((f, i) => (
            <FaqItem key={f.q} f={f} isWide={isWide} open={openFaq === i} onPress={() => setOpenFaq(openFaq === i ? null : i)} />
          ))}
        </View>
      </Section>

      {/* FINAL CTA — content centered; the character clusters bleed in from
          both edges as background decoration. Split into two separate
          portrait-shaped images (each anchored to its own edge, sized
          independently per breakpoint) rather than one wide combined image —
          a single wide image under `cover` on a narrow/tall mobile box
          cropped both character clusters out entirely; two independently-
          sized images stay fully visible, just smaller, at any width. */}
      <Section style={{ marginTop: isWide ? 140 : 80 }}>
        <View ref={finalRef} style={[styles.finalBox, !isWide && styles.finalBoxNarrow]}>
          <Animated.Image
            source={require('./assets/sectionimage1.png')}
            style={[styles.finalIllusLeft, { width: isWide ? 240 : 110, aspectRatio: 381 / 546 }, finalIllusStyle]}
            resizeMode="contain"
          />
          <Animated.Image
            source={require('./assets/sectionimage2.png')}
            style={[styles.finalIllusRight, { width: isWide ? 240 : 110, aspectRatio: 369 / 546 }, finalIllusStyle]}
            resizeMode="contain"
          />
          <View style={styles.finalInner}>
            <Animated.Text style={[styles.finalText, finalHead, { opacity: finalTextOpacity, transform: [{ translateY: finalTextTranslate }] }]}>
              You can't scroll{'\n'}anymore. Better{'\n'}go out.
            </Animated.Text>
            <Animated.Text style={[styles.finalSoon, { fontSize: isWide ? 22 : 18, opacity: finalBtnOpacity, transform: [{ translateY: finalBtnTranslate }] }]}>
              Spurth is coming soon.
            </Animated.Text>
          </View>
        </View>
      </Section>

      {/* FOOTER */}
      <Section style={{ marginTop: 100, paddingTop: 40, paddingBottom: 44, borderTopWidth: 1, borderTopColor: LINE }}>
        <View style={[styles.footerRow, !isWide && { flexDirection: 'column', gap: 28 }]}>
          <View style={{ maxWidth: 260 }}>
            <View style={styles.navBrand}>
              <Logo height={22} />
            </View>
            <Text style={styles.footerTagline}>Find something worth doing.</Text>
          </View>
          <View style={styles.footerCol}>
            <Text style={styles.footerHeading}>Discover</Text>
            <NavLink to="activities" label="Activities" reduced={reduced} style={footerAnchor} />
            <NavLink to="story" label="How it works" reduced={reduced} style={footerAnchor} />
            <NavLink to="go-with" label="Go with" reduced={reduced} style={footerAnchor} />
            <NavLink to="nearby" label="Nearby" reduced={reduced} style={footerAnchor} />
          </View>
          <View style={styles.footerCol}>
            <Text style={styles.footerHeading}>Spurth</Text>
            {/* Real anchors (not Text): StyleSheet.create() output isn't a
                plain DOM style object on react-native-web, so these take an
                inline style. The legal pages are real files served at these
                paths — Play Console and the app link to them. */}
            <a href="/privacy/" className="link" style={footerAnchor}>Privacy</a>
            <a href="/terms/" className="link" style={footerAnchor}>Terms</a>
            <a href="mailto:support@spurth.com" className="link" style={footerAnchor}>Contact</a>
          </View>
        </View>
        <Text style={styles.copyright}>© {new Date().getFullYear()} Spurth</Text>
      </Section>
    </Animated.ScrollView>
  );
}

const footerAnchor = { color: MUTE, fontSize: 13.5, fontFamily: Fonts.medium, textDecoration: 'none' };
const navAnchor = { color: MUTE, fontSize: 14, fontFamily: Fonts.medium, textDecoration: 'none' };
// OpenStreetMap's licence requires this credit on any map made from its data.
const mapCredit = { position: 'absolute', right: 14, bottom: 11, color: 'rgba(244,244,246,0.55)', fontSize: 10.5, fontFamily: Fonts.medium, textDecoration: 'none', textShadow: MAP_HALO };

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  rootContent: { paddingBottom: 20 },
  section: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 20 },
  sectionAnchor: { scrollMarginTop: 84 },

  // Nav
  nav: { borderBottomWidth: 1, borderBottomColor: LINE, position: 'sticky', top: 0, zIndex: 40, backgroundColor: 'rgba(10,10,12,0.9)' },
  navInner: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, gap: 32 },
  navBrand: { flexDirection: 'row', alignItems: 'center', marginRight: 'auto' },
  navLinks: { flexDirection: 'row', gap: 26 },

  // Typography
  // Big headlines are set in Syne (Fonts.display) at weight 800. It runs wide, so
  // they get a little negative tracking. Small titles stay in Manrope.
  h1: { color: '#fff', fontFamily: Fonts.display, fontWeight: '800', letterSpacing: -1.5 },
  h2: { color: '#fff', fontFamily: Fonts.display, fontWeight: '800', letterSpacing: -1 },
  lead: { color: MUTE, fontSize: 17, lineHeight: 26, fontFamily: Fonts.regular, marginTop: 22, maxWidth: 460 },
  leadSmall: { color: MUTE, fontSize: 15, lineHeight: 23, fontFamily: Fonts.regular },

  rowBetween: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, marginBottom: 36 },


  // Hero layout
  heroTopRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 56, marginBottom: 56 },
  heroSideCol: { width: 460, alignItems: 'center', justifyContent: 'center' },
  heroSideIllus: { width: '100%', height: 380 },
  // Categories
  catCard: { borderRadius: 20, overflow: 'hidden', backgroundColor: RAISE },
  catCardLabel: { position: 'absolute', left: 22, bottom: 20 },
  catCardTitle: { color: '#fff', fontSize: 22, fontFamily: Fonts.extrabold, letterSpacing: -0.5 },
  catCardSub: { color: 'rgba(244,244,246,0.6)', fontSize: 12.5, marginTop: 4, fontFamily: Fonts.medium },


  // Story — minimal scroll-parallax photo sections
  parallaxRow: { flexDirection: 'row', alignItems: 'center', gap: 40 },
  parallaxCopy: { gap: 4 },
  storyNum: { color: TEAL, fontSize: 13, fontFamily: Fonts.extrabold, letterSpacing: 0.5 },
  storyTitle: { color: '#fff', fontSize: 24, fontFamily: Fonts.extrabold, letterSpacing: -0.4, marginTop: 8 },
  storyBody: { color: MUTE, fontSize: 15, lineHeight: 23, fontFamily: Fonts.regular, marginTop: 8, maxWidth: 380 },


  // Go With
  goRow: { flexDirection: 'row', alignItems: 'center', gap: 64 },
  goCopy: { gap: 0 },
  goPoint: { borderTopWidth: 1, borderTopColor: LINE, paddingTop: 20, marginTop: 24, maxWidth: 420 },
  goPointTitle: { color: '#fff', fontSize: 19, fontFamily: Fonts.extrabold, letterSpacing: -0.3 },
  goPointBody: { color: MUTE, fontSize: 15, lineHeight: 23, fontFamily: Fonts.regular, marginTop: 8 },
  goCards: { alignItems: 'stretch' },
  goCardRow: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  goCardCol: { minWidth: 0, gap: 16 },
  goCaption: { color: MUTE, fontSize: 13, fontFamily: Fonts.semibold, alignSelf: 'center' },

  // Statement
  statement: { overflow: 'hidden', justifyContent: 'center' },
  statementInner: { paddingHorizontal: 20, maxWidth: 1240, width: '100%', alignSelf: 'center' },
  statementText: { color: '#fff', fontFamily: Fonts.display, fontWeight: '800', letterSpacing: -1.5 },

  // Nearby
  mapBox: { borderRadius: 24, overflow: 'hidden', marginTop: 4, borderWidth: 1, borderColor: LINE, backgroundColor: MAP.land },
  // A plain white dot with a dark ring so it separates from the streets under it.
  mapDot: { position: 'absolute', width: 11, height: 11, marginLeft: -5.5, marginTop: -5.5, borderRadius: 99, backgroundColor: '#F4F4F6', borderWidth: 2.5, borderColor: MAP.land },
  // Two lines of type, centred on the dot, lifted off the map by a dark halo.
  mapLabel: { position: 'absolute', marginTop: -15 },
  mapLabelText: { color: '#F4F4F6', fontSize: 13, lineHeight: 16, fontFamily: Fonts.bold, whiteSpace: 'nowrap', textShadow: MAP_HALO },
  mapLabelPlace: { color: 'rgba(244,244,246,0.62)', fontSize: 11, lineHeight: 14, fontFamily: Fonts.medium, whiteSpace: 'nowrap', textShadow: MAP_HALO },
  mapPlaceLabel: { position: 'absolute', transform: [{ translateX: -24 }], color: 'rgba(244,244,246,0.4)', fontSize: 10, letterSpacing: 1.6, fontFamily: Fonts.bold, textShadow: MAP_HALO },
  mapRiverLabel: { color: 'rgba(120,175,200,0.7)', fontSize: 11, letterSpacing: 0.6, fontFamily: Fonts.medium, fontStyle: 'italic' },
  mapScale: { position: 'absolute', left: 16, bottom: 12, alignItems: 'flex-start', gap: 3 },
  mapScaleText: { color: 'rgba(244,244,246,0.55)', fontSize: 10, fontFamily: Fonts.medium, textShadow: MAP_HALO },
  mapScaleBar: { height: 5, borderLeftWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(244,244,246,0.5)' },

  // Create — free-floating character
  heroCharCopy: { marginTop: 20, alignItems: 'center' },
  heroCharHeadline: { textAlign: 'center', maxWidth: 760, alignSelf: 'center' },
  heroCharSub: { textAlign: 'center', marginTop: 16, maxWidth: 480, alignSelf: 'center' },

  // FAQ
  faqGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  faqItem: { borderWidth: 1, borderColor: LINE, borderRadius: 18, backgroundColor: SURFACE, padding: 18 },
  faqHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  faqQ: { color: '#fff', fontSize: 15, fontFamily: Fonts.bold, letterSpacing: -0.2, flex: 1 },
  faqA: { color: MUTE, fontSize: 13.5, lineHeight: 21, fontFamily: Fonts.regular, marginTop: 12 },

  // Final CTA — content centered, character clusters anchored to each edge
  finalBox: {
    borderRadius: 26, borderWidth: 1, borderColor: LINE, backgroundColor: RAISE,
    overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 72, paddingHorizontal: 56,
  },
  // The 110px-wide characters are ~157px tall; the extra bottom padding keeps
  // the closing line above them instead of running into them.
  finalBoxNarrow: { paddingTop: 48, paddingBottom: 176, paddingHorizontal: 20 },
  finalInner: { alignItems: 'center', zIndex: 1 },
  finalText: { color: '#fff', fontFamily: Fonts.display, fontWeight: '800', letterSpacing: -1.5, textAlign: 'center' },
  finalSoon: { color: TEAL, fontFamily: Fonts.bold, letterSpacing: -0.2, textAlign: 'center', marginTop: 24 },
  finalIllusLeft: { position: 'absolute', left: 0, bottom: 0 },
  finalIllusRight: { position: 'absolute', right: 0, bottom: 0 },

  // Footer
  footerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  footerCol: { gap: 10 },
  footerHeading: { color: '#5E5E68', fontSize: 10.5, fontFamily: Fonts.bold, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 2 },
  footerLink: { color: MUTE, fontSize: 13.5, fontFamily: Fonts.medium },
  footerTagline: { color: MUTE, fontSize: 13.5, lineHeight: 20, fontFamily: Fonts.regular, marginTop: 12 },
  copyright: { color: '#5E5E68', fontSize: 12, fontFamily: Fonts.regular, marginTop: 36 },
});
