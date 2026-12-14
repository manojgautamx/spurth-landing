// react-native-web has no font-linking step, so register the font files as
// @font-face rules under the family names the page's styles use.
import manropeExtraLight from './assets/fonts/Manrope-ExtraLight.ttf';
import manropeLight from './assets/fonts/Manrope-Light.ttf';
import manropeRegular from './assets/fonts/Manrope-Regular.ttf';
import manropeMedium from './assets/fonts/Manrope-Medium.ttf';
import manropeSemiBold from './assets/fonts/Manrope-SemiBold.ttf';
import manropeBold from './assets/fonts/Manrope-Bold.ttf';
import manropeExtraBold from './assets/fonts/Manrope-ExtraBold.ttf';
import syne from './assets/fonts/Syne-latin.woff2';
import ionicons from 'react-native-vector-icons/Fonts/Ionicons.ttf';

// [family, file, format, weight]. Manrope is one static file per weight, so each
// has its own family name. Syne is a single variable file covering 400-800, so it
// is registered once with a weight range and the page picks a weight with
// fontWeight (the headlines use 800).
const FONT_FACES = [
  ['Manrope-ExtraLight', manropeExtraLight, 'truetype', 'normal'],
  ['Manrope-Light', manropeLight, 'truetype', 'normal'],
  ['Manrope-Regular', manropeRegular, 'truetype', 'normal'],
  ['Manrope-Medium', manropeMedium, 'truetype', 'normal'],
  ['Manrope-SemiBold', manropeSemiBold, 'truetype', 'normal'],
  ['Manrope-Bold', manropeBold, 'truetype', 'normal'],
  ['Manrope-ExtraBold', manropeExtraBold, 'truetype', 'normal'],
  ['Syne', syne, 'woff2', '400 800'],
  ['Ionicons', ionicons, 'truetype', 'normal'],
];

const style = document.createElement('style');
style.textContent = FONT_FACES.map(([family, url, format, weight]) => `
  @font-face {
    font-family: '${family}';
    src: url('${url}') format('${format}');
    font-weight: ${weight};
    font-display: swap;
  }
`).join('\n');
document.head.appendChild(style);
