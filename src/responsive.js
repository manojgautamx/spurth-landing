import { useWindowDimensions } from 'react-native';

// The page is the design drawn at a fixed width and scaled to fit: the 1440 px
// desktop design from this width up, the 390 px phone design below it.
export const WIDE_MIN = 1000;
const DESKTOP_W = 1440;
const PHONE_W = 390;

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const wide = width >= WIDE_MIN;
  // Desktop: fill the window (up to 1.5x the design). Phones: fill the window, but
  // never smaller than 0.8x (a 320 px phone) or larger than 1.3x (a tablet), so
  // text stays readable and the column does not get absurdly wide.
  const scale = wide
    ? Math.min(width / DESKTOP_W, 1.5)
    : Math.min(Math.max(width / PHONE_W, 0.8), 1.3);
  return { width, height, wide, scale, designW: wide ? DESKTOP_W : PHONE_W };
}
