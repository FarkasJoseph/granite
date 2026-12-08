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
  const plain = view && view.plain;
  const content = h('div', { class: 'set' },
    h('h2', {}, 'Reading settings'),
    !plain && seg('Show English', 'mode', [['reveal', 'On tap'], ['interleaved', 'Under each'], ['parallel', 'Side by side']]),
    !plain && fallback,
    h('div', { class: 'set-row' }, h('div', { class: 'lab' }, 'Text size'), h('div', { class: 'size-row' }, minus, sizeLabel, plus)),
    seg('Typeface', 'face', [['garamond', 'Garamond'], ['source', 'Source Serif']]),
    seg('Theme', 'theme', [['auto', 'Auto'], ['light', 'Light', swatch(THEME_BG.light)], ['sepia', 'Sepia', swatch(THEME_BG.sepia)], ['dark', 'Dark', swatch(THEME_BG.dark)]]),
    !plain && h('label', { class: 'toggle', for: 'opt-gloss' }, h('span', {}, 'Underline words with notes'), gloss),
    matchMedia('(hover: hover) and (pointer: fine)').matches &&
      h('p', { class: 'set-foot' }, plain ? 'Keys: [ and ] change chapter, Esc closes.' : 'Keys: ↑ ↓ move between sentences, Enter shows the English, [ and ] change chapter, Esc closes.'));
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
  const b = iconButton('side', 'Show contents', { class: 'ib side-toggle', 'aria-pressed': String(settings.sidebar) });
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
  const sideBySide = settings.mode === 'parallel' && !(view && view.plain);
  const show = view && view.name === 'reader' && wideEnoughForSidebar() && settings.sidebar && !sideBySide;
  const had = document.body.classList.contains('with-side');
  document.body.classList.toggle('with-side', !!show);
  sidebar.hidden = !show;
  const t = bar.querySelector('.side-toggle');
  if (t) t.hidden = !(wideEnoughForSidebar() && !sideBySide);
  if (had !== !!show && reader) reader.relayout();
}

function tocList(book, { current, compact } = {}) {
  const prog = store.progress.get(book.id);
  const stateOf = sec => {
    const p = prog[sec.id] || 0;
    return p >= 0.97 ? h('span', { class: 'state done', 'aria-label': 'read' }, '✓') : p > 0.02 ? h('span', { class: 'state' }, `${Math.round(p * 100)}%`) : h('span', { class: 'state' });
  };
  if (book.kind === 'plain') {
    // Chapters under their part and book headings ("Part I", "Book I: The History of a Family").
    const items = [];
    let prev = [];
    for (const sec of book.sections) {
      const path = sec.path || [];
      let i = 0;
      while (i < path.length && path[i] === prev[i]) i++;
      for (; i < path.length; i++) items.push(h('li', { class: `grp lv${i}` }, path[i]));
      prev = path;
      items.push(h('li', {},
        h('a', { href: `#/b/${book.id}/${sec.id}`, 'aria-current': sec.id === current ? 'page' : null },
          h('span', { class: 'where' }, sec.title), stateOf(sec))));
    }
    return h('ol', { class: 'toc grouped' }, items);
  }
  // A book in parts (Siddhartha) has no numerals, so it drops the numeral column like the grouped English books.
  const parts = book.sections.some(s => s.part);
  return h('ol', { class: parts ? 'toc grouped' : 'toc' }, book.sections.flatMap((sec, i) => {
    const state = stateOf(sec);
    const en = sec.numeral ? sec.dateEn : sec.titleEn === sec.title ? '' : `${sec.titleEn}${compact || !sec.by ? '' : ` by ${sec.by}`}`;
    const part = sec.part && sec.part !== book.sections[i - 1]?.part && h('li', { class: 'grp', lang: 'de' }, sec.part);
    return [part, h('li', {},
      h('a', { href: `#/b/${book.id}/${sec.id}`, 'aria-current': sec.id === current ? 'page' : null },
        !parts && h('span', { class: 'num', 'aria-hidden': 'true' }, sec.numeral),
        h('span', { class: 'where' },
          sec.numeral ? h('span', { class: 'vh' }, `${sectionLabel(sec)}: `) : null,
          sec.numeral ? sec.place : h('span', { lang: 'de' }, sec.title),
          en && h('span', { class: 'when' }, en)),
        state))].filter(Boolean);
  }));
}

// ---------- Views ----------

async function showLibrary() {
  const v = view;
  const lib = await getLibrary();
  if (view !== v) return;
  setBar({ title: '', right: [savedButton(), settingsButton()] });
  const shelf = (title, sub, books) => books.length ? h('section', { class: 'shelf' },
    h('h2', { class: 'shelf-h' }, title), h('p', { class: 'page-sub' }, sub), h('div', { class: 'books' }, books.map(bookCard))) : null;
  main.replaceChildren(h('div', { class: 'page lib' },
    h('h1', { class: 'page-h' }, 'Library'),
    shelf('German with English', 'Sentence by sentence, with notes on harder words.', lib.filter(b => b.kind !== 'plain')),
    shelf('In English', 'Public domain translations from Standard Ebooks.', lib.filter(b => b.kind === 'plain'))));
}

function bookCard(b) {
  const prog = store.progress.get(b.id);
  const done = Object.values(prog).filter(p => p >= 0.97).length;
  const mean = b.sections ? Object.values(prog).reduce((a, p) => a + p, 0) / b.sections : 0;
  const place = store.place.get(b.id);
  const cont = place && place.section && b.sectionLabels && b.sectionLabels[place.section];
  const cover = b.cover
    ? h('a', { class: 'cover img', href: `#/b/${b.id}`, 'aria-hidden': 'true', tabindex: '-1' }, h('img', { src: b.cover, alt: '', loading: 'lazy' }))
    : h('a', { class: 'cover', href: `#/b/${b.id}`, 'aria-hidden': 'true', tabindex: '-1' }, h('b', {}, b.authorShort || b.author), h('i', { lang: b.lang }, b.title));
  return h('div', { class: 'book' },
    cover,
    h('div', {},
      h('div', { class: 'book-a' }, b.author),
      h('h3', { class: 'book-t', lang: b.lang }, h('a', { href: `#/b/${b.id}`, style: 'text-decoration:none' }, b.title)),
      b.titleEn && h('div', { class: 'book-en' }, b.titleEn),
      h('div', { class: 'book-meta' }, b.year ? `${b.year} · ${b.blurb}` : b.blurb),
      mean > 0 && h('div', { class: 'bar-mini', style: `--p:${mean.toFixed(3)}`, 'aria-hidden': 'true' }, h('i')),
      done > 0 && h('div', { class: 'book-meta' }, `${done} of ${b.sections} read`),
      h('a', { class: 'book-go', href: cont ? `#/b/${b.id}/${place.section}` : `#/b/${b.id}` },
        cont ? `Continue: ${cont}` : 'Open', h('span', { html: icon.next, style: 'display:inline-flex' }))));
}

async function showToc(bookId) {
  const v = view;
  const book = await getBook(bookId);
  if (view !== v) return;
  view.plain = book.kind === 'plain';
  setBar({ left: [backLink('#/', 'Library')], title: 'Contents', right: [settingsButton()] });
  const place = store.place.get(book.id);
  const plain = book.kind === 'plain';
  main.replaceChildren(h('div', { class: 'page' },
    h('header', { class: 'toc-head' },
      h('span', { class: 'book-a' }, book.author),
      h('h1', { lang: book.lang }, book.title),
      h('p', {}, plain ? (book.translator ? `Translated by ${book.translator}` : '') : `${book.titleEn} · ${book.years}`)),
    tocList(book, { current: place && place.section }),
    h('p', { class: 'about' }, book.about, ' ',
      h('a', { href: book.source.url, rel: 'noopener' }, plain ? 'Standard Ebooks page' : book.source.label), '.')));
}

async function showReader(bookId, sectionId, focusId) {
  const v = view;
  const book = await getBook(bookId);
  if (view !== v) return;
  const section = book.sections.find(s => s.id === sectionId);
  if (!section) { location.replace(`#/b/${bookId}`); return; }
  const plain = book.kind === 'plain';
  view.plain = plain;
  const speak = iconButton('speak', 'Read aloud', { 'aria-pressed': 'false' });
  speak.addEventListener('click', () => reader && reader.toggleSpeech());
  setBar({
    left: [sidebarButton(), backLink(`#/b/${book.id}`, 'Contents')],
    title: plain || section.numeral ? sectionLabel(section) : h('span', { lang: 'de' }, section.title),
    sub: plain ? book.title : section.numeral ? section.dateEn : section.by || (section.titleEn !== section.title && section.titleEn),
    right: [!plain && (section.audio || 'speechSynthesis' in window) && speak, settingsButton()],
  });
  sidebar.replaceChildren(h('div', { class: 'side-h' }, book.titleEn || book.title), tocList(book, { current: section.id, compact: true }));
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
  exp.addEventListener('click', () => getLibrary().then(lib => exportCSV(store.saved.all(), lib)));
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

function exportCSV(list, lib) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const bookName = id => { const b = lib.find(x => x.id === id); return b ? `${b.authorShort}, ${b.title}` : id; };
  const rows = ['#separator:Comma', '#html:true', '#columns:German;English;Context;Translation;Source;Tags'];
  for (const w of list) {
    rows.push([
      esc((w.article ? w.article + ' ' : '') + w.lemma),
      esc(w.meaning) + (w.note ? `<br><small>${esc(w.note)}</small>` : ''),
      markWord(w.de, w.text, 'b'),
      esc(w.en),
      esc(`${bookName(w.book)}, ${w.where}`),
      'granite ' + w.book,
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
  const v = view = {};
  // A big English book can take a few seconds on a phone the first time; say so rather than look stuck.
  const slow = setTimeout(() => { if (view === v) main.replaceChildren(h('p', { class: 'loading' }, 'Loading…')); }, 400);
  let m;
  try {
    if ((m = hash.match(/^#\/b\/([\w-]+)\/([\w-]+)(?:\/([\w.-]+))?$/))) {
      v.name = 'reader';
      await showReader(m[1], m[2], m[3]);
    } else if ((m = hash.match(/^#\/b\/([\w-]+)\/?$/))) {
      v.name = 'toc';
      updateSidebar();
      await showToc(m[1]);
    } else if (hash === '#/saved') {
      v.name = 'saved';
      updateSidebar();
      showSaved();
    } else {
      v.name = 'library';
      updateSidebar();
      await showLibrary();
    }
    clearTimeout(slow);
    if (view !== v) return; // the reader moved on while this page was loading
    if (v.name !== 'reader') window.scrollTo(0, 0);
  } catch (e) {
    clearTimeout(slow);
    if (view !== v) return;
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
