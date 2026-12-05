import { h, icon, iconButton, showOverlay, closeOverlay, toast } from './ui.js';
import * as store from './store.js';
import { openReader, sectionLabel, stopSpeech } from './reader.js';

const main = document.getElementById('main');
const bar = document.getElementById('bar');
const sidebar = document.getElementById('sidebar');
const THEME_BG = { light: '#faf8f3', sepia: '#f4ecd9', dark: '#0f0f10' };

let settings = store.getSettings();
let reader = null;
let view = null; // { name, book, section }
const cache = new Map();

history.scrollRestoration = 'manual';

function getJSON(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then(r => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return r.json();
    }).catch(e => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}
const getLibrary = () => getJSON('data/library.json');
const getBook = id => getJSON(`data/books/${id}.json`);

// ---------- Settings ----------

function applySettings() {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.face = settings.face;
  root.style.setProperty('--scale', String(1 + 0.08 * settings.size));
  document.body.classList.toggle('no-gloss', !settings.glossMarks);
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  metas.forEach(m => {
    const dark = (m.getAttribute('media') || '').includes('dark');
    m.content = settings.theme === 'auto' ? (dark ? THEME_BG.dark : THEME_BG.light) : THEME_BG[settings.theme];
  });
}

function updateSettings(patch) {
  settings = store.setSettings(patch);
  applySettings();
  updateSidebar();
  if (reader) reader.applySettings(settings);
}

function seg(label, key, options) {
  const wrap = h('div', { class: 'set-row' }, h('div', { class: 'lab', id: `lab-${key}` }, label));
  const group = h('div', { class: 'seg', role: 'group', 'aria-labelledby': `lab-${key}` });
  const paint = () => group.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(settings[key]))));
  for (const [value, text, extra] of options) {
    const b = h('button', { type: 'button', 'data-v': value, html: (extra || '') + text });
    b.addEventListener('click', () => { updateSettings({ [key]: value }); paint(); });
    group.append(b);
  }
  paint();
  wrap.append(group);
  return wrap;
}

function openSettings(anchor) {
  const sizeLabel = h('div', { class: 'size-sample', 'aria-live': 'polite' });
  const paintSize = () => { sizeLabel.textContent = settings.size === 0 ? 'Default size' : `Size ${settings.size > 0 ? '+' : ''}${settings.size}`; };
  const minus = h('button', { class: 'btn', type: 'button', 'aria-label': 'Smaller text', html: '<span style="font-size:14px">A</span>' });
  const plus = h('button', { class: 'btn', type: 'button', 'aria-label': 'Larger text', html: '<span style="font-size:21px">A</span>' });
  const steps = store.SIZE_STEPS;
  minus.addEventListener('click', () => { updateSettings({ size: Math.max(steps[0], settings.size - 1) }); paintSize(); });
  plus.addEventListener('click', () => { updateSettings({ size: Math.min(steps[steps.length - 1], settings.size + 1) }); paintSize(); });
  paintSize();

  const gloss = h('input', { type: 'checkbox', id: 'opt-gloss' });
  gloss.checked = settings.glossMarks;
  gloss.addEventListener('change', () => updateSettings({ glossMarks: gloss.checked }));

  const fallback = h('p', { class: 'set-foot', hidden: true }, 'Side by side needs a wider window, so this one shows the English under each sentence.');
  const paintFallback = () => {
    fallback.hidden = !(view && view.name === 'reader' && settings.mode === 'parallel' && document.body.dataset.effectiveMode !== 'parallel');
  };
  const swatch = c => `<span class="sw-theme" style="background:${c}"></span>`;
  const content = h('div', { class: 'set' },
    h('h2', {}, 'Reading settings'),
    seg('Show English', 'mode', [['reveal', 'On tap'], ['interleaved', 'Under each'], ['parallel', 'Side by side']]),
    fallback,
    h('div', { class: 'set-row' }, h('div', { class: 'lab' }, 'Text size'), h('div', { class: 'size-row' }, minus, sizeLabel, plus)),
    seg('Typeface', 'face', [['garamond', 'Garamond'], ['source', 'Source Serif']]),
    seg('Theme', 'theme', [['auto', 'Auto'], ['light', 'Light', swatch(THEME_BG.light)], ['sepia', 'Sepia', swatch(THEME_BG.sepia)], ['dark', 'Dark', swatch(THEME_BG.dark)]]),
    h('label', { class: 'toggle', for: 'opt-gloss' }, h('span', {}, 'Underline words with notes'), gloss),
    matchMedia('(hover: hover) and (pointer: fine)').matches &&
      h('p', { class: 'set-foot' }, 'Keys: ↑ ↓ move between sentences, Enter shows the English, [ and ] change letter, Esc closes.'));
  content.addEventListener('click', () => requestAnimationFrame(paintFallback));
  paintFallback();
  showOverlay(content, { anchor, label: 'Reading settings', kind: window.innerWidth >= 600 ? 'popover' : 'sheet-tall' });
}

// ---------- Chrome ----------

function setBar({ left = [], title = '', sub = '', right = [] }) {
  bar.querySelector('.bar-l').replaceChildren(...left.filter(Boolean));
  bar.querySelector('.bar-title').replaceChildren(title, sub ? h('small', {}, sub) : '');
  bar.querySelector('.bar-r').replaceChildren(...right.filter(Boolean));
  bar.style.setProperty('--p', 0);
  bar.classList.remove('tucked', 'scrolled');
}

function backLink(href, label) {
  return h('a', { class: 'ib back', href, html: icon.back + `<span>${label}</span>` });
}

function settingsButton() {
  const b = iconButton('text', 'Reading settings');
  b.addEventListener('click', () => openSettings(b));
  return b;
}

function savedButton() {
  const n = store.saved.all().length;
  return h('a', { class: 'ib', href: '#/saved', 'aria-label': `Saved words (${n})`, title: 'Saved words', html: icon.saved });
}

function sidebarButton() {
  const b = iconButton('side', 'Show letters', { class: 'ib side-toggle', 'aria-pressed': String(settings.sidebar) });
  b.addEventListener('click', () => {
    updateSettings({ sidebar: !settings.sidebar });
    b.setAttribute('aria-pressed', String(settings.sidebar));
  });
  return b;
}

function wideEnoughForSidebar() {
  return window.innerWidth >= 1100;
}

function updateSidebar() {
  const show = view && view.name === 'reader' && wideEnoughForSidebar() && settings.sidebar && settings.mode !== 'parallel';
  const had = document.body.classList.contains('with-side');
  document.body.classList.toggle('with-side', !!show);
  sidebar.hidden = !show;
  const t = bar.querySelector('.side-toggle');
  if (t) t.hidden = !(wideEnoughForSidebar() && settings.mode !== 'parallel');
  if (had !== !!show && reader) reader.relayout();
}

function tocList(book, { current, compact } = {}) {
  const prog = store.progress.get(book.id);
  return h('ol', { class: 'toc' }, book.sections.map(sec => {
    const p = prog[sec.id] || 0;
    const state = p >= 0.97 ? h('span', { class: 'state done', 'aria-label': 'read' }, '✓') : p > 0.02 ? h('span', { class: 'state' }, `${Math.round(p * 100)}%`) : h('span', { class: 'state' });
    return h('li', {},
      h('a', { href: `#/b/${book.id}/${sec.id}`, 'aria-current': sec.id === current ? 'page' : null },
        h('span', { class: 'num', 'aria-hidden': 'true' }, sec.numeral),
        h('span', { class: 'where' },
          sec.numeral ? h('span', { class: 'vh' }, `${sectionLabel(sec)}: `) : null,
          sec.numeral ? sec.place : h('span', { lang: 'de' }, sec.title),
          h('span', { class: 'when' }, sec.numeral ? sec.dateEn : `${sec.titleEn}${compact ? '' : ` by ${sec.by}`}`)),
        state));
  }));
}

// ---------- Views ----------

async function showLibrary() {
  const lib = await getLibrary();
  setBar({ title: '', right: [savedButton(), settingsButton()] });
  const cards = [];
  for (const b of lib) {
    const prog = store.progress.get(b.id);
    const done = Object.values(prog).filter(p => p >= 0.97).length;
    const mean = b.sections ? Object.values(prog).reduce((a, p) => a + p, 0) / b.sections : 0;
    const place = store.place.get(b.id);
    const cont = place && place.section && b.sectionLabels && b.sectionLabels[place.section];
    cards.push(h('div', { class: 'book' },
      h('a', { class: 'cover', href: `#/b/${b.id}`, 'aria-hidden': 'true', tabindex: '-1' }, h('b', {}, b.authorShort || b.author), h('i', { lang: b.lang }, b.title)),
      h('div', {},
        h('div', { class: 'book-a' }, b.author),
        h('h2', { class: 'book-t', lang: b.lang }, h('a', { href: `#/b/${b.id}`, style: 'text-decoration:none' }, b.title)),
        h('div', { class: 'book-en' }, b.titleEn),
        h('div', { class: 'book-meta' }, `${b.year} · ${b.blurb}`),
        h('div', { class: 'bar-mini', style: `--p:${mean.toFixed(3)}`, 'aria-hidden': 'true' }, h('i')),
        h('div', { class: 'book-meta' }, done ? `${done} of ${b.sections} read` : 'Not started'),
        h('a', { class: 'book-go', href: cont ? `#/b/${b.id}/${place.section}` : `#/b/${b.id}` },
          cont ? `Continue: ${cont}` : 'Open', h('span', { html: icon.next, style: 'display:inline-flex' })))));
  }
  main.replaceChildren(h('div', { class: 'page' },
    h('h1', { class: 'page-h' }, 'Library'),
    h('p', { class: 'page-sub' }, 'German texts with English alongside, sentence by sentence.'),
    h('div', { class: 'books' }, cards)));
}

async function showToc(bookId) {
  const book = await getBook(bookId);
  setBar({ left: [backLink('#/', 'Library')], title: 'Contents', right: [settingsButton()] });
  const place = store.place.get(book.id);
  main.replaceChildren(h('div', { class: 'page' },
    h('header', { class: 'toc-head' },
      h('span', { class: 'book-a' }, book.author),
      h('h1', { lang: 'de' }, book.title),
      h('p', {}, `${book.titleEn} · ${book.years}`)),
    tocList(book, { current: place && place.section }),
    h('p', { class: 'about' }, book.about, ' ', h('a', { href: book.source.url, rel: 'noopener' }, 'Scan of the 1929 edition'), '.')));
}

async function showReader(bookId, sectionId, focusId) {
  const book = await getBook(bookId);
  const section = book.sections.find(s => s.id === sectionId);
  if (!section) { location.replace(`#/b/${bookId}`); return; }
  const speak = iconButton('speak', 'Read aloud', { 'aria-pressed': 'false' });
  speak.addEventListener('click', () => reader && reader.toggleSpeech());
  setBar({
    left: [sidebarButton(), backLink(`#/b/${book.id}`, 'Contents')],
    title: section.numeral ? sectionLabel(section) : h('span', { lang: 'de' }, section.title),
    sub: section.numeral ? section.dateEn : section.by,
    right: ['speechSynthesis' in window && speak, settingsButton()],
  });
  sidebar.replaceChildren(h('div', { class: 'side-h' }, book.titleEn), tocList(book, { current: section.id, compact: true }));
  updateSidebar();
  reader = openReader(main, { book, section, settings, focusId });
  const cur = sidebar.querySelector('[aria-current="page"]');
  if (cur) cur.scrollIntoView({ block: 'nearest' });
}

function showSaved() {
  const list = store.saved.all();
  setBar({ left: [backLink('#/', 'Library')], title: 'Saved words', right: [settingsButton()] });
  const page = h('div', { class: 'page' }, h('h1', { class: 'page-h' }, 'Saved words'));
  if (!list.length) {
    page.append(h('p', { class: 'empty' }, 'Nothing saved yet. While reading, tap an underlined word and choose “Save word”.'));
    main.replaceChildren(page);
    return;
  }
  const exp = h('button', { class: 'btn primary', type: 'button', html: icon.download + '<span>Export for Anki (.csv)</span>' });
  exp.addEventListener('click', () => exportCSV(store.saved.all()));
  page.append(h('p', { class: 'page-sub' }, `${list.length} word${list.length === 1 ? '' : 's'}. The export has the word, its meaning and the sentence it came from.`), h('div', { class: 'actions' }, exp));
  const ul = h('ul', { class: 'saved-list' });
  for (const w of list) {
    const rm = iconButton('trash', `Remove ${w.lemma}`);
    rm.addEventListener('click', () => { store.saved.remove(w.key); li.remove(); if (!ul.children.length) showSaved(); });
    const li = h('li', {},
      h('div', {},
        h('div', { class: 'sv-w', lang: 'de' }, w.article && h('span', { class: 'gl-art' }, w.article + ' '), w.lemma),
        h('div', { class: 'sv-m' }, w.meaning),
        h('div', { class: 'sv-c', lang: 'de', html: markWord(w.de, w.text) }),
        h('div', { class: 'sv-src' }, h('a', { href: `#/b/${w.book}/${w.section}/${w.sid}` }, w.where))),
      rm);
    ul.append(li);
  }
  page.append(ul);
  main.replaceChildren(page);
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function markWord(sentence, text, tag = 'mark') {
  let out = esc(sentence);
  for (const part of String(text).split(' … ')) {
    const p = esc(part);
    const i = out.indexOf(p);
    if (i >= 0) out = out.slice(0, i) + `<${tag}>${p}</${tag}>` + out.slice(i + p.length);
  }
  return out;
}

function exportCSV(list) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = ['#separator:Comma', '#html:true', '#columns:German;English;Context;Translation;Source;Tags'];
  for (const w of list) {
    rows.push([
      esc((w.article ? w.article + ' ' : '') + w.lemma),
      esc(w.meaning) + (w.note ? `<br><small>${esc(w.note)}</small>` : ''),
      markWord(w.de, w.text, 'b'),
      esc(w.en),
      esc(`Rilke, Briefe an einen jungen Dichter, ${w.where}`),
      'parallel-reader ' + w.book,
    ].map(q).join(','));
  }
  const blob = new Blob([rows.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'saved-words-anki.csv' });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast('CSV ready. In Anki: File → Import.');
}

// ---------- Router ----------

async function route() {
  closeOverlay(true);
  if (reader) { reader.destroy(); reader = null; }
  stopSpeech();
  const hash = location.hash || '#/';
  let m;
  try {
    if ((m = hash.match(/^#\/b\/([\w-]+)\/([\w-]+)(?:\/([\w.-]+))?$/))) {
      view = { name: 'reader' };
      await showReader(m[1], m[2], m[3]);
    } else if ((m = hash.match(/^#\/b\/([\w-]+)\/?$/))) {
      view = { name: 'toc' };
      updateSidebar();
      await showToc(m[1]);
      window.scrollTo(0, 0);
    } else if (hash === '#/saved') {
      view = { name: 'saved' };
      updateSidebar();
      showSaved();
      window.scrollTo(0, 0);
    } else {
      view = { name: 'library' };
      updateSidebar();
      await showLibrary();
      window.scrollTo(0, 0);
    }
  } catch (e) {
    console.error(e);
    main.replaceChildren(h('p', { class: 'empty' }, 'Couldn’t load this page. If you’re offline, open the app once while online so it can save the books.'));
  }
  main.focus({ preventScroll: true });
}

document.addEventListener('speech', e => {
  const b = bar.querySelector('[aria-label="Read aloud"], [aria-label="Stop reading aloud"]');
  if (b) b.setAttribute('aria-pressed', String(e.detail));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeOverlay();
});
let lastWidth = window.innerWidth;
window.addEventListener('resize', () => {
  if (window.innerWidth === lastWidth) return;
  lastWidth = window.innerWidth;
  updateSidebar();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);

applySettings();
window.addEventListener('hashchange', route);
route();

// On localhost the service worker only runs with ?sw, so edits aren't served from cache while developing.
const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
if ('serviceWorker' in navigator && (!isLocal || new URLSearchParams(location.search).has('sw'))) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
