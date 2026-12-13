import { useWindowDimensions } from 'react-native';

// At or above this width the page uses its desktop layout.
export const WEB_WIDE_BREAKPOINT = 900;

export function useIsWideWeb() {
  const { width } = useWindowDimensions();
  return width >= WEB_WIDE_BREAKPOINT;
}
