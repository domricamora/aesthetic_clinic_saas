/*
 * Builds the 1200 x 630 social share images (Open Graph) for the public pages,
 * every active treatment, public package and live blog post, in the brand fonts
 * and colours, into public/media/og/<key>.jpg. SeoComposer points og:image at them.
 * Rerun when treatments, packages or posts change.
 *
 * 1. Export the card list to storage/app/og-pages.json with php artisan tinker:
 *    [{ key, title, subtitle, image }], image being a file path on disk. Keys are
 *    the ones SeoComposer looks up: the page component, treatments, journal,
 *    treatment-<slug>, package-<slug>, post-<slug>.
 * 2. PLAYWRIGHT_CORE=<path to playwright-core> CHROME=<path to chrome.exe> node scripts/og-images.cjs
 *
 * Rendered by a real browser so the web fonts (Gloock, Hanken Grotesk)
 * are the ones the site uses; no font files are copied or converted.
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const root = path.resolve(__dirname, '..');
const cards = JSON.parse(
    fs.readFileSync(path.join(root, 'storage/app/og-pages.json'), 'utf8'),
);
const out = path.join(root, 'public/media/og');
const file = (p) => pathToFileURL(path.join(root, p)).href;
const serif = file(
    'node_modules/@fontsource/gloock/files/gloock-latin-400-normal.woff2',
);
// latin-ext carries the peso sign.
const sans = (subset) =>
    file(
        `node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-${subset}-wght-normal.woff2`,
    );
const mark = file('public/media/brand/mark-light.svg');
const escape = (s) =>
    String(s).replace(
        /[&<>"]/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    );

const html = (card) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Display'; src: url(${serif}) format('woff2'); }
@font-face { font-family: 'Body'; src: url(${sans('latin')}) format('woff2'); font-weight: 100 900; }
@font-face { font-family: 'Body'; src: url(${sans('latin-ext')}) format('woff2'); font-weight: 100 900; unicode-range: U+0100-02FF, U+1E00-1EFF, U+20A0-20C0; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; overflow: hidden; background: #35422E; color: #F9F6F1; }
.photo { position: absolute; top: 0; right: 0; bottom: 0; width: 540px; background: url(${pathToFileURL(card.image).href}) center / cover; }
.inner { position: absolute; top: 0; left: 0; bottom: 0; width: 660px; padding: 56px 60px; display: flex; flex-direction: column; justify-content: space-between; gap: 32px; }
.brand { display: flex; align-items: center; gap: 18px; font: 400 30px 'Display'; }
.brand img { width: 56px; height: 56px; }
h1 { font: 400 72px/1.1 'Display'; text-wrap: balance; }
p { margin-top: 20px; font: 400 26px/1.4 'Body'; color: #CDC0B0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.foot { border-top: 1px solid #CDC0B0; padding-top: 20px; font: 500 21px 'Body'; color: #EDE3D9; letter-spacing: 0.02em; }
</style></head><body>
<div class="photo"></div>
<div class="inner">
  <div class="brand"><img src="${mark}" alt=""> Aesthetic Clinic</div>
  <div class="text"><h1>${escape(card.title)}</h1><p>${escape(card.subtitle)}</p></div>
  <div class="foot">Makati · BGC · Cebu</div>
</div></body></html>`;

// Shrinks the title until the column fits; false if it never does.
const fit = () => {
    const h1 = document.querySelector('h1');
    const inner = document.querySelector('.inner');
    const fits = () =>
        inner.scrollHeight <= inner.clientHeight &&
        h1.scrollWidth <= h1.clientWidth &&
        h1.offsetHeight <= 260;
    for (let size = 72; size >= 36; size -= 2) {
        h1.style.fontSize = `${size}px`;
        if (fits()) return true;
    }
    return false;
};

void (async () => {
    fs.mkdirSync(out, { recursive: true });
    const browser = await chromium.launch({
        executablePath: process.env.CHROME,
    });
    const page = await browser.newPage({
        viewport: { width: 1200, height: 630 },
    });

    for (const card of cards) {
        const tmp = path.join(out, `.${card.key}.html`);
        fs.writeFileSync(tmp, html(card));
        await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        if (!(await page.evaluate(fit))) {
            throw new Error(`${card.key}: title does not fit`);
        }
        await page.screenshot({
            path: path.join(out, `${card.key}.jpg`),
            type: 'jpeg',
            quality: 84,
        });
        fs.unlinkSync(tmp);
    }

    await browser.close();
    console.log(`${cards.length} images in public/media/og`);
})();
