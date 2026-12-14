// Builds src/kathmanduMapMeta.js and src/kathmanduMapPaths.js: the real street map behind the "Something is
// happening near you" section, as a handful of SVG path strings.
//
// Source: OpenStreetMap, served as vector tiles by OpenFreeMap (no API key).
// Map data (c) OpenStreetMap contributors, ODbL: the page prints that credit.
//
// This is a developer tool, not part of `npm run build`: the output is
// committed, so the site build never touches the network. Re-run it only to
// refresh the map or change the area:
//
//   npm install --no-save @mapbox/vector-tile pbf
//   node scripts/build-kathmandu-map.js [tilesDir]
//
// With a tilesDir that already holds the z14 tiles it reuses them; otherwise it
// downloads the ~35 tiles it needs once (sequentially, with a pause) into
// os.tmpdir(). Beyond "tiles", nothing else is fetched.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { VectorTile } = require('@mapbox/vector-tile');
const { PbfReader } = require('pbf');

const Z = 14;
// Area covered by the data. The page's two views (wide and phone) are crops of this.
const BBOX = { w: 85.268, e: 85.388, s: 27.655, n: 27.738 };
// Only this part is kept: the widest view the page uses, plus a small margin.
const KEEP = { w: 85.278, e: 85.374, s: 27.676, n: 27.728 };
// Projection: local equirectangular around the city centre, MPU metres per map unit.
const LAT0 = 27.702;
const LON0 = 85.326;
const MPU = 7.3;
const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON = 111320 * Math.cos((LAT0 * Math.PI) / 180);

const project = (lon, lat) => ({
  x: ((lon - LON0) * M_PER_DEG_LON) / MPU,
  y: (-(lat - LAT0) * M_PER_DEG_LAT) / MPU,
});

const tileX = (lon) => Math.floor(((lon + 180) / 360) * 2 ** Z);
const tileY = (lat) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** Z);
};
const tilePointToLonLat = (tx, ty, px, py, extent) => {
  const n = 2 ** Z;
  const lon = ((tx + px / extent) / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + py / extent)) / n))) * 180) / Math.PI;
  return [lon, lat];
};

async function ensureTiles(dir) {
  const x0 = tileX(BBOX.w), x1 = tileX(BBOX.e), y0 = tileY(BBOX.n), y1 = tileY(BBOX.s);
  fs.mkdirSync(dir, { recursive: true });
  let tpl = null;
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const file = path.join(dir, `${Z}_${x}_${y}.pbf`);
      if (fs.existsSync(file)) continue;
      if (!tpl) tpl = (await (await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0];
      const res = await fetch(tpl.replace('{z}', Z).replace('{x}', x).replace('{y}', y), {
        headers: { 'User-Agent': 'spurth-landing-map-build (static map extract)' },
      });
      if (!res.ok) throw new Error(`tile ${x}/${y}: HTTP ${res.status}`);
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      console.log('downloaded', x, y);
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  return { x0, x1, y0, y1 };
}

// ---- geometry helpers ------------------------------------------------------

// Douglas-Peucker, tolerance in map units.
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = 0, idx = -1;
    const A = pts[a], B = pts[b];
    const dx = B.x - A.x, dy = B.y - A.y, len2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const P = pts[i];
      let d;
      if (len2 === 0) d = Math.hypot(P.x - A.x, P.y - A.y);
      else {
        const t = Math.max(0, Math.min(1, ((P.x - A.x) * dx + (P.y - A.y) * dy) / len2));
        d = Math.hypot(P.x - (A.x + t * dx), P.y - (A.y + t * dy));
      }
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// Keep only the runs of a line that lie inside the box (plus one neighbour on
// each side so the stroke still reaches the edge).
function clipRuns(pts, box) {
  const inside = pts.map((p) => p.x >= box.x0 && p.x <= box.x1 && p.y >= box.y0 && p.y <= box.y1);
  const runs = [];
  let cur = null;
  for (let i = 0; i < pts.length; i++) {
    const near = inside[i] || inside[i - 1] || inside[i + 1];
    if (near) { (cur = cur || []).push(pts[i]); } else if (cur) { runs.push(cur); cur = null; }
  }
  if (cur) runs.push(cur);
  return runs.filter((r) => r.length >= 2);
}

// Relative-coordinate SVG path (M abs, then l dx dy ...). Integers keep it small.
function lineToD(pts, close) {
  const r = pts.map((p) => [Math.round(p.x), Math.round(p.y)]);
  const out = [];
  for (let i = 1; i < r.length; i++) if (r[i][0] !== r[i - 1][0] || r[i][1] !== r[i - 1][1]) out.push(r[i]);
  if (!out.length) return '';
  let d = `M${r[0][0]} ${r[0][1]}l`;
  let px = r[0][0], py = r[0][1];
  d += out.map(([x, y]) => { const s = `${x - px} ${y - py}`; px = x; py = y; return s; }).join(' ');
  return close ? d + 'z' : d;
}

// ---- main ------------------------------------------------------------------

// Which tile features go into which output path, and how finely to simplify them.
const LINE_LAYERS = {
  // key: [layer, classes, tolerance]
  motorway: ['transportation', ['motorway', 'trunk'], 0.7],
  primary: ['transportation', ['primary'], 0.7],
  secondary: ['transportation', ['secondary'], 0.8],
  tertiary: ['transportation', ['tertiary'], 0.9],
  minor: ['transportation', ['minor'], 1.6],
  river: ['waterway', ['river', 'canal'], 0.8],
  stream: ['waterway', ['stream'], 1.0],
  taxiway: ['aeroway', ['taxiway'], 1.0],
  runway: ['aeroway', ['runway'], 1.0],
};
const POLY_LAYERS = {
  water: ['water', null, 1.0],
  grass: ['landcover', ['grass'], 1.2],
  wood: ['landcover', ['wood'], 1.2],
  pitch: ['landuse', ['pitch', 'stadium'], 0.8],
  apron: ['aeroway', ['apron', 'aerodrome'], 1.2],
};

async function main() {
  const dir = process.argv[2] || path.join(os.tmpdir(), 'spurth-ktm-tiles');
  const { x0, x1, y0, y1 } = await ensureTiles(dir);

  const a = project(KEEP.w, KEEP.n), b = project(KEEP.e, KEEP.s);
  const xOff = -Math.floor(a.x), yOff = -Math.floor(a.y);
  const width = Math.ceil(b.x) + xOff, height = Math.ceil(b.y) + yOff;
  const box = { x0: -30, y0: -30, x1: width + 30, y1: height + 30 };
  const shift = (p) => ({ x: p.x + xOff, y: p.y + yOff });

  const lines = Object.fromEntries(Object.keys(LINE_LAYERS).map((k) => [k, []]));
  const polys = Object.fromEntries(Object.keys(POLY_LAYERS).map((k) => [k, []]));
  const seen = new Set();

  for (let tx = x0; tx <= x1; tx++) {
    for (let ty = y0; ty <= y1; ty++) {
      const tile = new VectorTile(new PbfReader(fs.readFileSync(path.join(dir, `${Z}_${tx}_${ty}.pbf`))));
      for (const [key, [layerName, classes, tol]] of Object.entries(LINE_LAYERS)) {
        const layer = tile.layers[layerName];
        if (!layer) continue;
        for (let i = 0; i < layer.length; i++) {
          const f = layer.feature(i);
          if (f.type !== 2 || !classes.includes(f.properties.class)) continue;
          // Bridges/tunnels stay drawn; they are still the road. Skip footpath-class noise only.
          for (const ring of f.loadGeometry()) {
            const pts = ring.map((p) => shift(project(...tilePointToLonLat(tx, ty, p.x, p.y, layer.extent))));
            for (const run of clipRuns(pts, box)) {
              const d = lineToD(simplify(run, tol), false);
              // A road spans tile seams, so identical fragments can repeat in the tile buffer.
              if (d && !seen.has(key + d)) { seen.add(key + d); lines[key].push(d); }
            }
          }
        }
      }
      for (const [key, [layerName, classes, tol]] of Object.entries(POLY_LAYERS)) {
        const layer = tile.layers[layerName];
        if (!layer) continue;
        for (let i = 0; i < layer.length; i++) {
          const f = layer.feature(i);
          if (f.type !== 3) continue;
          if (classes && !classes.includes(f.properties.class)) continue;
          if (layerName === 'water' && f.properties.class === 'swimming_pool') continue;
          for (const ring of f.loadGeometry()) {
            const pts = ring.map((p) => shift(project(...tilePointToLonLat(tx, ty, p.x, p.y, layer.extent))));
            const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
            if (Math.max(...xs) < box.x0 || Math.min(...xs) > box.x1 || Math.max(...ys) < box.y0 || Math.min(...ys) > box.y1) continue;
            const area = Math.abs(pts.reduce((s, p, j) => { const q = pts[(j + 1) % pts.length]; return s + (p.x * q.y - q.x * p.y); }, 0)) / 2;
            if (area < 6) continue; // sub-pixel specks
            const d = lineToD(simplify(pts, tol), true);
            if (d && !seen.has(key + d)) { seen.add(key + d); polys[key].push(d); }
          }
        }
      }
    }
  }

  const paths = {};
  for (const [k, v] of [...Object.entries(polys), ...Object.entries(lines)]) paths[k] = v.join('');

  const sizes = Object.entries(paths).map(([k, v]) => `${k} ${(v.length / 1024).toFixed(1)}KB`).join(', ');
  console.log('path sizes:', sizes);

  const header = `// GENERATED by scripts/build-kathmandu-map.js. Do not edit by hand.
//
// Central Kathmandu. Map data (c) OpenStreetMap contributors (ODbL), via
// OpenFreeMap vector tiles. Units: 1 unit = ${MPU} m, +x east, +y south.
`;
  const meta = { lat0: LAT0, lon0: LON0, mpu: MPU, xOff, yOff, width, height };
  // Tiny, so it ships in the main bundle. The street paths are ~150 KB and
  // live in their own file, loaded only when the map is about to be seen.
  const metaFile = `${header}//
// Projection constants for src/kathmanduMap.js.
export const MAP_META = ${JSON.stringify(meta)};
`;
  const pathsFile = `${header}export default ${JSON.stringify(paths)};
`;
  const srcDir = path.resolve(__dirname, '..', 'src');
  fs.writeFileSync(path.join(srcDir, 'kathmanduMapMeta.js'), metaFile);
  fs.writeFileSync(path.join(srcDir, 'kathmanduMapPaths.js'), pathsFile);
  console.log(`wrote src/kathmanduMapMeta.js and src/kathmanduMapPaths.js (${(pathsFile.length / 1024).toFixed(0)} KB), canvas ${width}x${height}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
