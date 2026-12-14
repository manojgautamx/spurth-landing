// Registers the two font files as @font-face rules. Both are the latin subset
// from Google Fonts (SIL Open Font License), downloaded once and served from
// this site so visitors' browsers never contact Google:
//   Gabarito 800     https://fonts.googleapis.com/css2?family=Gabarito:wght@800
//   Manrope 200-800  https://fonts.googleapis.com/css2?family=Manrope:wght@400..800
// To refresh one, fetch that URL with a browser user agent and download the
// `latin` woff2 it lists.
import gabarito from './assets/fonts/Gabarito-800-latin.woff2';
import manrope from './assets/fonts/Manrope-latin.woff2';

// [family, file, weight]
const FONT_FACES = [
  ['Gabarito', gabarito, '800'],
  ['Manrope', manrope, '200 800'],
];

const style = document.createElement('style');
style.textContent = FONT_FACES.map(([family, url, weight]) => `
  @font-face {
    font-family: '${family}';
    src: url('${url}') format('woff2');
    font-weight: ${weight};
    font-display: swap;
  }
`).join('\n');
document.head.appendChild(style);
