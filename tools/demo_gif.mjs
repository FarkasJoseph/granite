// Records short demo videos of the app (phone and iPad) and turns them into GIFs with ffmpeg.
// node tools/demo_gif.mjs [base-url]   (default: the local dev server)
import { webkit } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdir, rm, readdir, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = process.argv[2] || 'http://localhost:8642/';
const OUT = join(ROOT, 'qa', 'demo');
const wait = ms => new Promise(r => setTimeout(r, ms));

async function record(name, viewport, script) {
  const tmp = join(OUT, 'tmp-' + name);
  await rm(tmp, { recursive: true, force: true });
  const browser = await webkit.launch();
  const ctx = await browser.newContext({
    viewport, deviceScaleFactor: 2, hasTouch: true, colorScheme: 'light',
    recordVideo: { dir: tmp, size: { width: viewport.width * 2, height: viewport.height * 2 } },
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('demo')) { localStorage.clear(); sessionStorage.setItem('demo', '1'); }
  });
  await script(page);
  await ctx.close();
  await browser.close();
  const [file] = await readdir(tmp);
  await rename(join(tmp, file), join(OUT, name + '.webm'));
  await rm(tmp, { recursive: true, force: true });
}

// Smooth scroll the way a finger would, in small steps.
async function glide(page, dy, ms = 900) {
  const steps = Math.max(1, Math.round(ms / 30));
  for (let i = 0; i < steps; i++) { await page.evaluate(d => window.scrollBy(0, d), dy / steps); await wait(30); }
}
const tapText = async (page, sel, hasText) => { await page.locator(sel, { hasText }).first().click(); await wait(700); };
// Tap the middle of the sentence's first line (a sentence can start mid-line, after the previous one).
async function tapSentence(page, id) {
  const p = await page.evaluate(id => {
    const r = document.querySelector(`.s[data-id="${id}"] .de`).getClientRects()[0];
    const y = r.top + r.height / 2;
    for (let x = r.left + r.width / 2; x < r.right; x += 6) {
      const el = document.elementFromPoint(x, y);
      if (el && el.closest(`.s[data-id="${id}"]`) && !el.closest('.g')) return { x, y };
    }
    return { x: r.left + 4, y };
  }, id);
  await page.mouse.click(p.x, p.y);
  await wait(900);
}
const tapGloss = async (page, id, n = 0) => { await page.locator(`.s[data-id="${id}"] .g`).nth(n).click(); await wait(1300); };

await mkdir(OUT, { recursive: true });

await record('phone', { width: 390, height: 844 }, async page => {
  await page.goto(BASE + '#/');
  await page.evaluate(() => document.fonts.ready);
  await wait(1500);
  await tapText(page, '.book-go', /Open|Continue/);
  await wait(800);
  await tapText(page, 'main .toc a', 'Paris');
  await wait(1200);
  await glide(page, 260);
  await wait(500);
  await tapSentence(page, 'l1.003');
  await tapSentence(page, 'l1.006');
  await wait(900);
  await tapSentence(page, 'l1.003');
  await wait(400);
  await tapGloss(page, 'l1.008');
  await page.locator('.gl-act button').click();
  await wait(900);
  await page.keyboard.press('Escape');
  await wait(600);
  await page.evaluate(() => document.querySelector('.s[data-id="l1.020"]').scrollIntoView({ block: 'start', behavior: 'smooth' }));
  await wait(1200);
  await glide(page, -60, 300);
  await page.locator('button[aria-label="Reading settings"]').click();
  await wait(1100);
  await tapText(page, '.seg button', 'Under each');
  await wait(500);
  await tapText(page, '.seg button', 'Sepia');
  await wait(900);
  await page.keyboard.press('Escape');
  await wait(900);
  await glide(page, 300, 1000);
  await wait(1500);
});

await record('ipad', { width: 1376, height: 1032 }, async page => {
  await page.goto(BASE + '#/b/rilke-briefe/l4');
  await page.evaluate(() => document.fonts.ready);
  await wait(1500);
  await page.evaluate(() => document.querySelector('.s[data-id="l4.010"]').scrollIntoView({ block: 'center', behavior: 'smooth' }));
  await wait(1200);
  await tapSentence(page, 'l4.010');
  await tapSentence(page, 'l4.011');
  await wait(700);
  await tapGloss(page, 'l4.010', 1);
  await page.keyboard.press('Escape');
  await wait(500);
  await page.locator('button[aria-label="Reading settings"]').click();
  await wait(1000);
  await tapText(page, '.seg button', 'Side by side');
  await wait(400);
  await tapText(page, '.seg button', 'Dark');
  await wait(800);
  await page.keyboard.press('Escape');
  await wait(1000);
  await glide(page, 360, 1100);
  await wait(1500);
});

// webm -> gif in 2 passes so the palette fits the page colours. The denoise and mpdecimate drop the
// near-identical frames the video encoder produces while nothing moves, and diff_mode only stores what changed.
for (const [name, width] of [['phone', 360], ['ipad', 720]]) {
  const src = join(OUT, name + '.webm');
  const pal = join(OUT, name + '-palette.png');
  const f = `fps=8,scale=${width}:-1:flags=lanczos,hqdn3d=1.5:1.5:3:3,mpdecimate=hi=768:lo=320:frac=0.4`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', `${f},palettegen=stats_mode=diff:max_colors=128`, pal]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-i', pal, '-lavfi', `${f} [x]; [x][1:v] paletteuse=dither=none:diff_mode=rectangle`, '-fps_mode', 'vfr', join(OUT, name + '.gif')]);
  await rm(pal);
}
console.log('wrote qa/demo/phone.gif and qa/demo/ipad.gif');
