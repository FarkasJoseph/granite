// Renders the app icon (two columns of text lines: German solid, English faded) to the PNG sizes the PWA needs.
// node tools/make_icons.mjs
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const RED = '#a3372a';
const INK = '#fbf3e4';
const left = [128, 112, 128, 80];
const right = [128, 120, 92, 112];
const bars = (x, widths, opacity) => widths.map((w, i) =>
  `<rect x="${x}" y="${150 + i * 58}" width="${w}" height="24" rx="12" fill="${INK}" opacity="${opacity}"/>`).join('');

const svg = rounded => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="${RED}"/>
${bars(112, left, 1)}${bars(272, right, 0.5)}
</svg>`;

await writeFile(new URL('../icons/favicon.svg', import.meta.url), svg(true));

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, rounded] of [
  ['icon-192.png', 192, true], ['icon-512.png', 512, true],
  ['icon-maskable-512.png', 512, false], ['apple-touch-icon.png', 180, false],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(rounded).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: fileURLToPath(new URL(`../icons/${name}`, import.meta.url)), omitBackground: true });
}
await browser.close();
console.log('icons written');
