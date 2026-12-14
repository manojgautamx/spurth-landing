// Helpers for the Kathmandu map in the "Something is happening near you" section.
// The street geometry is generated (scripts/build-kathmandu-map.js) and big, so
// it is a separate chunk loaded only when the map is about to scroll into view.
// This file holds what is needed up front: turning real latitude/longitude into
// positions on that map, and the two crops (wide and phone).
import { MAP_META } from './kathmanduMapMeta';

const { lat0, lon0, mpu, xOff, yOff } = MAP_META;
const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON = 111320 * Math.cos((lat0 * Math.PI) / 180);

// lat/lon -> map units (the coordinate space of the SVG paths).
export function project(lat, lon) {
  return {
    x: ((lon - lon0) * M_PER_DEG_LON) / mpu + xOff,
    y: (-(lat - lat0) * M_PER_DEG_LAT) / mpu + yOff,
  };
}

export const metersToUnits = (m) => m / mpu;

function viewAround(lat, lon, w, h) {
  const c = project(lat, lon);
  return { x: c.x - w / 2, y: c.y - h / 2, w, h };
}

// Wide: Swayambhu to Boudha across the city, about 8.8 km wide.
// Narrow (phones): Thamel to Tundikhel and Anamnagar, about 2.8 km wide.
export const VIEWS = {
  wide: viewAround(27.702, 85.326, 1200, 690),
  narrow: viewAround(27.7075, 85.318, 380, 500),
};

// Position of a lat/lon inside a view, as percentages of the map box.
export function placeInView(view, lat, lon) {
  const p = project(lat, lon);
  return { left: ((p.x - view.x) / view.w) * 100, top: ((p.y - view.y) / view.h) * 100 };
}

export const MAP_SIZE = { width: MAP_META.width, height: MAP_META.height };

// Loads the street paths on demand. `require.ensure` rather than `import()`
// because this project's Babel step compiles modules to CommonJS, which would
// turn a dynamic import() back into a plain require and put the paths in the
// main bundle again.
let pathsPromise = null;
export function loadMapPaths() {
  if (!pathsPromise) {
    pathsPromise = new Promise((resolve, reject) => {
      // The inner call must be spelled `require(...)`: webpack only follows
      // that exact name when it builds the chunk.
      require.ensure([], () => resolve(require('./kathmanduMapPaths').default), reject, 'kathmandu-map');
    });
  }
  return pathsPromise;
}
