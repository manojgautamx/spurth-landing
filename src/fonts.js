// react-native-web has no font-linking step, so register the font files as
// @font-face rules under the family names the page's styles use.
import manropeExtraLight from './assets/fonts/Manrope-ExtraLight.ttf';
import manropeLight from './assets/fonts/Manrope-Light.ttf';
import manropeRegular from './assets/fonts/Manrope-Regular.ttf';
import manropeMedium from './assets/fonts/Manrope-Medium.ttf';
import manropeSemiBold from './assets/fonts/Manrope-SemiBold.ttf';
import manropeBold from './assets/fonts/Manrope-Bold.ttf';
import manropeExtraBold from './assets/fonts/Manrope-ExtraBold.ttf';
import ionicons from 'react-native-vector-icons/Fonts/Ionicons.ttf';

const FONT_FACES = [
  ['Manrope-ExtraLight', manropeExtraLight],
  ['Manrope-Light', manropeLight],
  ['Manrope-Regular', manropeRegular],
  ['Manrope-Medium', manropeMedium],
  ['Manrope-SemiBold', manropeSemiBold],
  ['Manrope-Bold', manropeBold],
  ['Manrope-ExtraBold', manropeExtraBold],
  ['Ionicons', ionicons],
];

const style = document.createElement('style');
style.textContent = FONT_FACES.map(([family, url]) => `
  @font-face {
    font-family: '${family}';
    src: url('${url}') format('truetype');
    font-display: swap;
  }
`).join('\n');
document.head.appendChild(style);
