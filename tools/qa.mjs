// UX test pass: screenshots across the device matrix plus automated checks.
// node tools/qa.mjs [--shots] [--checks] [--only=<device-substring>]
import { chromium, webkit } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { createServer } from 'node:http';
import { readFile, readdir, mkdir, writeFile, rm } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = new Set(process.argv.slice(2));
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
const DO_SHOTS = args.has('--shots') || !args.has('--checks');
const DO_CHECKS = args.has('--checks') || !args.has('--shots');
const BOOK = 'rilke-briefe';

// ---------- static server ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4' };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = normalize(join(ROOT, p));
    if (!f.startsWith(normalize(ROOT))) throw 0;
    res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' });
    res.end(await readFile(f));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;

// ---------- matrix ----------
const D = (name, w, h, engine, touch = true, mobile = true) => ({ name, w, h, engine, touch, mobile });
const DEVICES = [
  D('ipad13-portrait', 1032, 1376, 'webkit'), D('ipad13-landscape', 1376, 1032, 'webkit'),
  D('ipad129-portrait', 1024, 1366, 'webkit'), D('ipad129-landscape', 1366, 1024, 'webkit'),
  D('ipad11-portrait', 834, 1210, 'webkit'), D('ipad11-landscape', 1210, 834, 'webkit'),
  D('ipad-split400-portrait', 400, 1376, 'webkit'), D('ipad-split520-portrait', 520, 1376, 'webkit'),
  D('ipad-split700-portrait', 700, 1376, 'webkit'), D('ipad-split900-portrait', 900, 1376, 'webkit'),
  D('iphone-portrait', 390, 844, 'webkit'), D('iphone-landscape', 844, 390, 'webkit'),
  D('iphonepromax-portrait', 430, 932, 'webkit'), D('iphonese-portrait', 375, 667, 'webkit'),
  D('android-portrait', 412, 915, 'chromium'), D('android-landscape', 915, 412, 'chromium'),
  D('desktop1440-landscape', 1440, 900, 'chromium', false, false), D('desktop1920-landscape', 1920, 1080, 'chromium', false, false),
].filter(d => !ONLY || d.name.includes(ONLY));

const engines = { webkit: await webkit.launch(), chromium: await chromium.launch() };
const problems = [];
const note = (where, msg) => { problems.push(`${where}: ${msg}`); console.log(`  PROBLEM ${where}: ${msg}`); };

async function newPage(dev, settings = {}, { scheme = 'light' } = {}) {
  const ctx = await engines[dev.engine].newContext({
    viewport: { width: dev.w, height: dev.h }, deviceScaleFactor: 2, isMobile: dev.engine === 'chromium' ? dev.mobile : undefined,
    hasTouch: dev.touch, colorScheme: scheme, reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => note(dev.name, `page error: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') note(dev.name, `console error: ${m.text()}`); });
  await page.addInitScript(s => {
    if (!sessionStorage.getItem('qa-init')) {
      localStorage.clear();
      localStorage.setItem('pr:v1:settings', JSON.stringify(s));
      localStorage.setItem('pr:v1:hinted', 'true');
      sessionStorage.setItem('qa-init', '1');
    }
  }, settings);
  return { ctx, page };
}

async function go(page, hash) {
  // Mark the current page so a hash change waits for the new one, not the old one still on screen.
  await page.evaluate(h => { const c = document.querySelector('main > *'); if (c && location.hash !== h) c.dataset.stale = '1'; }, hash).catch(() => {});
  await page.goto(BASE + hash);
  await page.waitForSelector('main > :not(.loading):not([data-stale])');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(120);
}

async function scrollToSentence(page, id, frac = 0.35) {
  await page.evaluate(([id, frac]) => {
    const el = document.querySelector(`.s[data-id="${id}"] .de`);
    window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - window.innerHeight * frac);
  }, [id, frac]);
  await page.waitForTimeout(250);
}

async function tap(page, selector) {
  const el = page.locator(selector).first();
  await el.scrollIntoViewIfNeeded();
  await el.click();
  await page.waitForTimeout(220);
}

// gloss whose word sits nearest the right edge (or left) among visible ones
async function edgeGloss(page, side) {
  return page.evaluate(side => {
    const vw = innerWidth, vh = innerHeight;
    const els = [...document.querySelectorAll('.g')].map(e => ({ e, r: e.getClientRects()[0] })).filter(x => x.r && x.r.top > 120 && x.r.bottom < vh - 80);
    if (!els.length) return null;
    els.sort((a, b) => side === 'right' ? b.r.right - a.r.right : a.r.left - b.r.left);
    els[0].e.setAttribute('data-qa', 'edge');
    return true;
  }, side);
}

async function shot(page, dir, name) {
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${name}.png`) });
}

// ---------- screenshots ----------
async function shootDevice(dev, theme) {
  const dir = join(ROOT, 'qa', 'screenshots', `${dev.name}-${theme}`);
  const { ctx, page } = await newPage(dev, { theme });
  await go(page, '#/');
  await shot(page, dir, '01-library');
  await go(page, `#/b/${BOOK}`);
  await shot(page, dir, '02-contents');
  await go(page, `#/b/${BOOK}/l1`);
  await shot(page, dir, '03-letter-top');
  await go(page, `#/b/${BOOK}/l4`);
  await scrollToSentence(page, 'l4.020', 0.2);
  for (const id of ['l4.021', 'l4.023', 'l4.024', 'l4.026']) {
    await page.evaluate(id => document.querySelector(`.s[data-id="${id}"]`).click(), id);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(250);
  await shot(page, dir, '04-mid-letter-revealed');
  // gloss in the middle of the screen
  const mid = await page.evaluate(() => {
    const vh = innerHeight;
    const g = [...document.querySelectorAll('.g')].find(e => { const r = e.getBoundingClientRect(); return r.top > vh * 0.3 && r.bottom < vh * 0.6; });
    if (g) g.setAttribute('data-qa', 'mid');
    return !!g;
  });
  if (mid) { await page.locator('[data-qa="mid"]').click(); await page.waitForTimeout(250); await shot(page, dir, '05-gloss'); await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
  if (await edgeGloss(page, 'right')) { await page.locator('[data-qa="edge"]').click(); await page.waitForTimeout(250); await shot(page, dir, '06-gloss-edge'); await checkOverlayInViewport(page, dev.name + ' gloss-edge'); await page.keyboard.press('Escape'); }
  await page.waitForFunction(() => !document.querySelector('.pop, .sheet, .scrim'));
  // Scrolling up should bring the tucked bar back. If it doesn't, record why and try once more.
  const state = () => page.evaluate(() => ({ y: Math.round(scrollY), bar: document.getElementById('bar').className, focus: document.activeElement?.className || document.activeElement?.tagName }));
  for (let attempt = 1; attempt <= 2; attempt++) {
    const before = await state();
    await page.evaluate(() => window.scrollBy(0, -80));
    const ok = await page.waitForFunction(() => !document.getElementById('bar').classList.contains('tucked'), null, { timeout: 3000 }).then(() => true, () => false);
    if (ok) break;
    note(`${dev.name}-${theme} bar`, `bar stayed tucked after scrolling up 80px (attempt ${attempt}): before ${JSON.stringify(before)}, after ${JSON.stringify(await state())}`);
  }
  await page.waitForTimeout(250);
  await page.locator('button[aria-label="Reading settings"]').click();
  await page.waitForTimeout(250);
  await shot(page, dir, '07-settings');
  await checkOverlayInViewport(page, dev.name + ' settings');
  await page.keyboard.press('Escape');
  // saved words: save a few from the gloss card
  for (const n of [0, 3, 7]) {
    await page.evaluate(n => { const g = document.querySelectorAll('.g')[n]; if (!g) return; g.scrollIntoView({ block: 'center' }); g.click(); }, n);
    await page.waitForTimeout(200);
    const save = page.locator('.gl-act button');
    if (await save.count()) await save.click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
  }
  await go(page, '#/saved');
  await shot(page, dir, '08-saved-words');
  await go(page, `#/b/${BOOK}/l7`);
  await page.evaluate(() => document.querySelector('.verse-title').scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -90));
  await page.waitForTimeout(250);
  await shot(page, dir, '09-sonnet');
  // the other two modes, mid-letter
  for (const mode of ['interleaved', 'parallel']) {
    await page.evaluate(m => { const s = JSON.parse(localStorage.getItem('pr:v1:settings')); s.mode = m; localStorage.setItem('pr:v1:settings', JSON.stringify(s)); }, mode);
    await go(page, `#/b/${BOOK}/l4`);
    await page.reload();
    await page.waitForSelector('.s');
    await page.evaluate(() => document.fonts.ready);
    await scrollToSentence(page, 'l4.020', 0.2);
    await shot(page, dir, `10-mode-${mode}`);
  }
  // English books: grouped contents, a play, verse with an endnote open, prose further down a chapter
  await go(page, '#/b/brothers-karamazov');
  await shot(page, dir, '11-en-contents');
  await go(page, '#/b/hamlet/s4');
  await shot(page, dir, '12-en-play');
  await go(page, '#/b/divine-comedy/s3');
  await page.locator('.nref').nth(1).click();
  await page.waitForTimeout(250);
  await shot(page, dir, '13-en-note');
  await checkOverlayInViewport(page, dev.name + ' endnote');
  await page.keyboard.press('Escape');
  await go(page, '#/b/monte-cristo/s5');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.4));
  await page.waitForTimeout(250);
  await shot(page, dir, '14-en-prose');
  // Siddhartha: contents with its two parts, and the first chapter with its dedication
  await go(page, '#/b/siddhartha');
  await shot(page, dir, '15-hesse-contents');
  await go(page, '#/b/siddhartha/c1');
  await shot(page, dir, '16-hesse-chapter');
  await ctx.close();
}

async function checkOverlayInViewport(page, where) {
  const r = await page.evaluate(() => {
    const el = document.querySelector('.pop, .sheet');
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { l: b.left, t: b.top, r: b.right, b: b.bottom, vw: document.documentElement.clientWidth, vh: innerHeight };
  });
  if (!r) return note(where, 'overlay did not open');
  if (r.l < 0 || r.t < 0 || r.r > r.vw + 0.5 || r.b > r.vh + 0.5) note(where, `overlay outside viewport ${JSON.stringify(r)}`);
}

// ---------- automated checks ----------
async function layoutChecks(dev) {
  for (const theme of ['light', 'dark', 'sepia']) {
    for (const size of [-3, 0, 4]) {
      for (const mode of ['reveal', 'interleaved', 'parallel']) {
        if (theme !== 'light' && (size !== 0 || mode !== 'reveal')) continue;
        const where = `${dev.name} ${theme} size${size} ${mode}`;
        const { ctx, page } = await newPage(dev, { theme, size, mode });
        for (const hash of ['#/', `#/b/${BOOK}`, `#/b/${BOOK}/l8`, '#/b/siddhartha', '#/b/siddhartha/c5', '#/saved', '#/b/brothers-karamazov', '#/b/hamlet/s3', '#/b/divine-comedy/s3']) {
          await go(page, hash);
          const reader = /\/(l8|c5)$/.test(hash);
          if (reader) {
            await page.evaluate(() => document.querySelectorAll('.s').forEach((s, i) => { if (i % 3 === 0) s.click(); }));
            await page.waitForTimeout(150);
          }
          const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
          if (o.sw > o.iw) note(`${where} ${hash}`, `horizontal overflow ${o.sw} > ${o.iw}`);
          const small = await page.evaluate(() => [...document.querySelectorAll('.ib, .btn, .toc a, .seg button, .sec-nav a, .book-go')]
            .filter(e => e.offsetParent !== null)
            .map(e => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
            .filter(x => x.w < 44 || x.h < 44));
          if (small.length) note(`${where} ${hash}`, `small tap targets ${JSON.stringify(small)}`);
          if (theme === 'light' && size === 0 && mode === 'reveal' || size === 0 && mode === 'reveal' && reader) {
            if (dev.name.startsWith('iphone-portrait') || dev.name.startsWith('ipad13') || dev.name.startsWith('desktop1440')) {
              const axe = await new AxeBuilder({ page }).analyze();
              for (const v of axe.violations.filter(v => ['serious', 'critical'].includes(v.impact))) {
                note(`${where} ${hash}`, `axe ${v.impact} ${v.id}: ${v.nodes.length} nodes, e.g. ${v.nodes[0].target.join(' ')} ${(v.nodes[0].failureSummary || '').split('\n').slice(1, 2).join('')}`);
              }
            }
          }
        }
        await ctx.close();
      }
    }
  }
}

async function interactionChecks(dev) {
  const where = dev.name;
  const { ctx, page } = await newPage(dev, {});
  await go(page, `#/b/${BOOK}/l3`);
  // tap to reveal and hide
  const sel = '.s[data-id="l3.012"]';
  await page.locator(sel + ' .de').scrollIntoViewIfNeeded();
  await page.evaluate(s => document.querySelector(s).click(), sel);
  await page.waitForTimeout(250);
  if (!(await page.locator(sel).evaluate(e => e.classList.contains('open')))) note(where, 'tap did not reveal');
  await page.evaluate(s => document.querySelector(s).click(), sel);
  await page.waitForTimeout(250);
  if (await page.locator(sel).evaluate(e => e.classList.contains('open'))) note(where, 'second tap did not hide');
  // anchor survives rotation / resize
  await scrollToSentence(page, 'l3.020', 0);
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('pr:v1:place:rilke-briefe')).anchor);
  const sizes = dev.w > dev.h ? [[dev.h, dev.w]] : [[dev.h, dev.w]];
  if (dev.name.startsWith('ipad13-portrait')) for (let w = 1376; w >= 400; w -= 122) sizes.push([w, 1032]);
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(350);
    const st = await page.evaluate(() => {
      const top = document.getElementById('bar').offsetHeight + 6;
      const s = [...document.querySelectorAll('.s')].find(e => e.firstChild.getBoundingClientRect().bottom > top);
      return { id: s && s.dataset.id, sw: document.documentElement.scrollWidth, iw: innerWidth };
    });
    if (st.sw > st.iw) note(`${where} resize ${w}x${h}`, `horizontal overflow ${st.sw} > ${st.iw}`);
    if (st.id !== before) note(`${where} resize ${w}x${h}`, `lost place: top sentence ${st.id}, expected ${before}`);
  }
  await page.setViewportSize({ width: dev.w, height: dev.h });
  await page.waitForTimeout(300);
  // reload restores position
  await scrollToSentence(page, 'l3.030', 0);
  await page.waitForTimeout(600);
  const want = await page.evaluate(() => JSON.parse(localStorage.getItem('pr:v1:place:rilke-briefe')).anchor);
  await page.reload();
  await page.waitForSelector('.s');
  await page.waitForTimeout(500);
  const got = await page.evaluate(() => {
    const top = document.getElementById('bar').offsetHeight + 6;
    const s = [...document.querySelectorAll('.s')].find(e => e.firstChild.getBoundingClientRect().bottom > top);
    return s && s.dataset.id;
  });
  if (got !== want) note(where, `reload restored ${got}, expected ${want}`);
  // keyboard (desktop and iPad with keyboard)
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const cur = await page.evaluate(() => document.querySelector('.s.cur')?.dataset.id);
  if (!cur) note(where, 'arrow keys did not select a sentence');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  if (!(await page.evaluate(() => document.querySelector('.s.cur')?.classList.contains('open')))) note(where, 'Enter did not reveal current sentence');
  await page.keyboard.press(']');
  await page.waitForTimeout(400);
  if (!page.url().endsWith('/l4')) note(where, `] went to ${page.url()}`);
  await page.keyboard.press('[');
  await page.waitForTimeout(400);
  if (!page.url().endsWith('/l3')) note(where, `[ went to ${page.url()}`);
  // Esc closes a gloss
  await page.evaluate(() => { const g = document.querySelectorAll('.g')[2]; if (!g) return; g.scrollIntoView({ block: 'center' }); g.click(); });
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  if (await page.locator('.pop, .sheet').count()) note(where, 'Esc did not close the gloss');
  // back navigation
  await go(page, `#/b/${BOOK}`);
  await page.locator('main .toc a').nth(2).click();
  await page.waitForSelector('.text');
  await page.goBack();
  await page.waitForTimeout(400);
  if (!page.url().endsWith(`#/b/${BOOK}`)) note(where, `back went to ${page.url()}`);
  // English book: place survives a resize and a reload
  await go(page, '#/b/monte-cristo/s3');
  await page.evaluate(() => { const p = document.querySelectorAll('.plain p')[40]; window.scrollTo(0, scrollY + p.getBoundingClientRect().top - 120); });
  await page.waitForTimeout(600);
  const topAnchor = () => page.evaluate(() => {
    const top = document.getElementById('bar').offsetHeight + 6;
    return [...document.querySelectorAll('.plain [data-id]')].find(e => e.getBoundingClientRect().bottom > top)?.dataset.id;
  });
  const en = await page.evaluate(() => JSON.parse(localStorage.getItem('pr:v1:place:monte-cristo')).anchor);
  await page.setViewportSize({ width: dev.h, height: dev.w });
  await page.waitForTimeout(400);
  if ((await topAnchor()) !== en) note(where, `English book lost place on rotate: ${await topAnchor()}, expected ${en}`);
  await page.setViewportSize({ width: dev.w, height: dev.h });
  await page.waitForTimeout(400);
  await page.reload();
  await page.waitForSelector('.plain');
  await page.waitForTimeout(500);
  if ((await topAnchor()) !== en) note(where, `English book reload restored ${await topAnchor()}, expected ${en}`);
  await ctx.close();
}

async function offlineCheck() {
  const ctx = await engines.chromium.newContext({ viewport: { width: 412, height: 915 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '?sw#/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.goto(BASE + '?sw#/b/rilke-briefe/l9');
  await page.waitForSelector('.s', { timeout: 5000 }).catch(() => note('offline', 'book did not load offline'));
  const fonts = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('21px "EB Garamond"') && [...document.fonts].some(f => f.family.includes('EB Garamond') && f.status === 'loaded'); });
  if (!fonts) note('offline', 'Garamond not loaded offline');
  const n = await page.locator('.s').count();
  await page.goto(BASE + '?sw#/b/siddhartha/c12');
  await page.waitForSelector('.s[data-id^="c12."]', { timeout: 5000 }).catch(() => note('offline', 'Siddhartha did not load offline'));
  console.log(`  offline: ${n} sentences rendered, fonts ok: ${fonts}`);
  await ctx.close();
}

async function contactSheet() {
  const base = join(ROOT, 'qa', 'screenshots');
  const order = d => DEVICES.findIndex(x => d.startsWith(x.name + '-'));
  const dirs = (await readdir(base)).sort((a, b) => order(a) - order(b) || a.localeCompare(b));
  const sections = [];
  for (const d of dirs) {
    const imgs = (await readdir(join(base, d))).filter(f => f.endsWith('.png')).sort();
    sections.push(`<section><h2>${d}</h2><div class="row">${imgs.map(f =>
      `<figure><a href="screenshots/${d}/${f}"><img loading="lazy" src="screenshots/${d}/${f}" alt="${d} ${f}"></a><figcaption>${f.slice(3, -4)}</figcaption></figure>`).join('')}</div></section>`);
  }
  await writeFile(join(ROOT, 'qa', 'contact-sheet.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Granite: screenshots</title>
<style>body{font:14px system-ui,sans-serif;margin:24px;background:#eee;color:#222}h2{font-size:15px;margin:28px 0 8px}
.row{display:flex;gap:12px;overflow-x:auto;padding-bottom:8px}figure{margin:0;flex:none}img{height:340px;display:block;border:1px solid #ccc;background:#fff}
figcaption{font-size:12px;color:#555;margin-top:4px}</style>
<h1>Granite: screenshots</h1><p>WebKit for Apple sizes, Chromium for Android and desktop. Click an image for full size.</p>
${sections.join('\n')}`);
  console.log(`contact sheet: ${dirs.length} device/theme sets`);
}

// ---------- run ----------
if (DO_SHOTS) {
  await rm(join(ROOT, 'qa', 'screenshots'), { recursive: true, force: true }).catch(() => {});
  for (const dev of DEVICES) {
    const themes = ['ipad13-portrait', 'ipad13-landscape', 'iphone-portrait', 'desktop1440-landscape'].includes(dev.name) ? ['light', 'dark', 'sepia'] : ['light'];
    for (const theme of themes) {
      console.log(`shots ${dev.name} ${theme}`);
      await shootDevice(dev, theme);
    }
  }
}
if (DO_CHECKS) {
  for (const dev of DEVICES) {
    console.log(`checks ${dev.name}`);
    await layoutChecks(dev);
    await interactionChecks(dev);
  }
  if (!ONLY) await offlineCheck();
}
if (DO_SHOTS && !ONLY) await contactSheet();
await writeFile(join(ROOT, 'qa', 'last-run.txt'), problems.join('\n') + '\n');
console.log(`\n${problems.length} problems`);
for (const b of Object.values(engines)) await b.close();
server.close();
