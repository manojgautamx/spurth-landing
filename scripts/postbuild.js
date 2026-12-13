// Turns webpack's output (web-build/) into the complete site: static files,
// the legal pages at their clean URLs, favicon + link-preview image, and the
// host config. Runs after `webpack`, before the prerender step.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const pub = path.join(root, 'public');
const out = path.join(root, 'web-build');

const copy = (from, to) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
};

(async () => {
  // Plain files
  copy(path.join(pub, 'robots.txt'), path.join(out, 'robots.txt'));
  copy(path.join(pub, 'sitemap.xml'), path.join(out, 'sitemap.xml'));

  // Android App Links verification — Android fetches this exact path over
  // plain HTTPS before trusting the installed app's intent-filter. Keep it
  // even though the web app is gone: the app is still installed on phones.
  copy(path.join(pub, '.well-known', 'assetlinks.json'), path.join(out, '.well-known', 'assetlinks.json'));

  // Legal pages at /terms/, /privacy/, /delete-account/ — Play Console and
  // the store listing link to these URLs.
  for (const page of ['terms', 'privacy', 'delete-account']) {
    copy(path.join(pub, `${page}.html`), path.join(out, page, 'index.html'));
  }

  // Favicon: the logo isn't square and browsers draw favicons in a square
  // slot, so pad it onto a transparent square instead of stretching it.
  const logo = path.join(root, 'src', 'assets', 'logo.png');
  const meta = await sharp(logo).metadata();
  const size = Math.max(meta.width, meta.height);
  await sharp(logo)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toFile(path.join(out, 'favicon.png'));

  // Link-preview image (og:image / twitter:image), 1200x630.
  const wordmark = await sharp(path.join(root, 'src', 'assets', 'logotext.png'))
    .resize({ width: 620, fit: 'inside', withoutEnlargement: true })
    .toBuffer();
  await sharp({ create: { width: 1200, height: 630, channels: 4, background: { r: 10, g: 10, b: 10, alpha: 1 } } })
    .composite([{ input: wordmark, gravity: 'center' }])
    .png()
    .toFile(path.join(out, 'og-image.png'));

  // Azure Static Web Apps: any path that isn't a real file (old app links
  // such as /login or /event/17) shows this page instead of a 404. Missing
  // static assets still 404 properly.
  const config = {
    navigationFallback: {
      rewrite: '/index.html',
      exclude: ['/*.{png,jpg,jpeg,gif,ico,svg,webp,ttf,otf,woff,woff2,txt,xml,json,js,css,map}', '/.well-known/*'],
    },
  };
  fs.writeFileSync(path.join(out, 'staticwebapp.config.json'), JSON.stringify(config, null, 2));

  console.log('postbuild: site assembled in web-build/');
})().catch((e) => { console.error(e); process.exit(1); });
