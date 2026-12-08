import { h, icon, iconButton, showOverlay, closeOverlay, overlayOpen, toast } from './ui.js';
import * as store from './store.js';

const WORDCHAR = /[\p{L}\p{N}]/u;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ARTICLE = { m: 'der', f: 'die', n: 'das' };
const GENDER = { m: 'masculine', f: 'feminine', n: 'neuter' };
const POS = { noun: 'noun', verb: 'verb', adj: 'adjective', adv: 'adverb', prep: 'preposition', conj: 'conjunction', pron: 'pronoun', particle: 'particle', phrase: 'phrase', num: 'number' };

export function findWord(s, w, from = 0) {
  let i = s.indexOf(w, from);
  while (i >= 0) {
    if (!WORDCHAR.test(s[i - 1] || '') && !WORDCHAR.test(s[i + w.length] || '')) return i;
    i = s.indexOf(w, i + 1);
  }
  return -1;
}

function glossSpans(de, glosses) {
  const spans = [];
  glosses.forEach((g, gi) => {
    const parts = [];
    let pos = 0;
    for (const part of g.text.split(' … ')) {
      const i = findWord(de, part, pos);
      if (i < 0) return;
      parts.push({ a: i, b: i + part.length, gi });
      pos = i + part.length;
    }
    spans.push(...parts);
  });
  spans.sort((x, y) => x.a - y.a);
  const out = [];
  let end = -1;
  for (const s of spans) if (s.a >= end) { out.push(s); end = s.b; }
  return out;
}

function sentenceEl(s) {
  const de = h('span', { class: 'de', lang: 'de' });
  let pos = 0;
  for (const sp of glossSpans(s.de, s.glosses || [])) {
    if (sp.a > pos) de.append(s.de.slice(pos, sp.a));
    de.append(h('span', { class: 'g', 'data-g': sp.gi, role: 'button', tabindex: '-1' }, s.de.slice(sp.a, sp.b)));
    pos = sp.b;
  }
  de.append(s.de.slice(pos));
  return h('span', { class: 's', 'data-id': s.id, tabindex: '-1' }, de, h('span', { class: 'en', lang: 'en' }, s.en || ''));
}

function blockEl(b) {
  const kids = [];
  b.sentences.forEach((s, i) => {
    if (i && (b.type === 'p' || b.type === 'dateline' || b.type === 'salutation')) kids.push(' ');
    kids.push(sentenceEl(s));
  });
  switch (b.type) {
    case 'p': return h('p', { class: 'blk para' }, kids);
    case 'dateline': return h('p', { class: 'blk dateline' }, kids);
    case 'salutation': return h('p', { class: 'blk salutation' }, kids);
    case 'dedication': return h('p', { class: 'blk dedication' }, kids);
    case 'heading': return h('h2', { class: 'blk verse-title' }, kids);
    case 'verse': return h('div', { class: 'blk verse' }, kids);
    case 'closing': return h('div', { class: 'blk closing' }, kids);
    default: return h('div', { class: 'blk' }, kids);
  }
}

export function sectionLabel(sec) {
  return sec.numeral ? `Letter ${sec.numeral}` : sec.label || sec.titleEn || sec.title;
}

// ---------- Read aloud ----------

const speech = { token: 0, el: null, bar: null, paused: false, keepAlive: 0, audio: null, blobs: new Map() };
// A silent clip played on the tap itself, so iOS lets the same audio element play the real file a moment later.
const SILENT = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
const RATES = [0.75, 0.85, 1, 1.25, 1.5];

function germanVoice() {
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices().filter(v => /^de([-_]|$)/i.test(v.lang));
  return vs.find(v => /de[-_]DE/i.test(v.lang) && v.localService) || vs.find(v => /de[-_]DE/i.test(v.lang)) || vs[0] || null;
}

export function stopSpeech() {
  speech.token++;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (speech.audio) { speech.audio.pause(); speech.audio.ontimeupdate = speech.audio.onended = speech.audio.onplay = speech.audio.onpause = null; }
  clearInterval(speech.keepAlive);
  document.querySelectorAll('.s.speaking').forEach(e => e.classList.remove('speaking'));
  speech.bar && speech.bar.remove();
  speech.bar = null;
  speech.el = null;
  speech.paused = false;
  document.dispatchEvent(new CustomEvent('speech', { detail: false }));
}

// ---------- Reader ----------

const ANCHORS = 'h1, h2, h3, h4, h5, h6, p, li, tr, dt, dd, img, .t-poem p > span, .t-verse p > span, .t-song p > span';

function plainAnchors(article) {
  const all = [...article.querySelectorAll(ANCHORS)];
  const leaves = all.filter(el => !el.querySelector(ANCHORS));
  leaves.forEach((el, i) => { el.dataset.id = 'p' + i; });
  return leaves;
}

export function openReader(main, { book, section, settings, focusId, onSettingsChange }) {
  const sections = book.sections;
  const idx = sections.findIndex(s => s.id === section.id);
  const prev = sections[idx - 1];
  const next = sections[idx + 1];
  const bar = document.getElementById('bar');
  let cur = null;
  let anchor = null;
  let lastW = window.innerWidth;
  let lastY = window.scrollY;
  let turnY = lastY; // where the current scroll direction began
  let saveTimer = 0;
  let raf = 0;

  // --- build
  const plain = book.kind === 'plain'; // English-only books: no sentences, notes instead of glosses
  const head = plain ? null : section.numeral
    ? h('h1', { class: 'sec-head', 'aria-label': `${sectionLabel(section)}, ${section.place}, ${section.dateEn}` },
        h('span', { class: 'sec-num', 'aria-hidden': 'true' }, section.numeral))
    : h('h1', { class: 'sec-head' },
        h('span', { class: 'sec-title', lang: 'de' }, section.title),
        section.titleEn !== section.title && h('span', { class: 'sec-sub' }, section.by ? `${section.titleEn} by ${section.by}` : section.titleEn));

  const article = plain
    ? h('article', { class: 'text plain', lang: book.lang, html: section.html })
    : h('article', { class: 'text', lang: 'de' }, head,
      h('div', { class: 'cols-h', 'aria-hidden': 'true' }, h('span', {}, 'Deutsch'), h('span', {}, 'English')));
  if (plain && !article.querySelector('h1, h2')) article.prepend(h('h1', {}, section.title));
  let hint = null;
  if (!plain && !store.load('hinted', false)) {
    hint = h('p', { class: 'hint', lang: 'en' }, 'Tap a sentence to see the English. Underlined words have notes.');
    article.append(hint);
  }
  if (!plain) for (const b of section.blocks) article.append(blockEl(b));

  const nav = h('nav', { class: 'sec-nav', 'aria-label': 'Next and previous' },
    prev && h('a', { class: 'prev', href: `#/b/${book.id}/${prev.id}` }, h('small', {}, '← Previous'), h('span', {}, sectionLabel(prev))),
    next && h('a', { class: 'next', href: `#/b/${book.id}/${next.id}` }, h('small', {}, 'Next →'), h('span', {}, sectionLabel(next))),
    !next && h('a', { class: 'next', href: `#/b/${book.id}` }, h('small', {}, 'Finished'), h('span', {}, 'Back to contents')));

  main.replaceChildren(article, nav);
  // Places to keep your spot by: sentences, or in a plain book its paragraphs, verse lines and headings.
  const sents = plain ? plainAnchors(article) : [...article.querySelectorAll('.s')];
  const byId = new Map(sents.map(e => [e.dataset.id, e]));
  const sentData = new Map(plain ? [] : section.blocks.flatMap(b => b.sentences).map(s => [s.id, s]));

  // --- mode and layout
  function applyMode() {
    let mode = plain ? 'plain' : settings.mode;
    if (mode === 'parallel') {
      const fs = parseFloat(getComputedStyle(article).fontSize);
      const perChar = settings.face === 'garamond' ? 0.38 : 0.45;
      const cs = getComputedStyle(main);
      const w = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const col = (w - 2.4 * fs) / 2;
      if (col / (fs * perChar) < 45) mode = 'interleaved';
    }
    document.body.classList.remove('m-reveal', 'm-interleaved', 'm-parallel', 'm-plain');
    document.body.classList.add('m-' + mode);
    document.body.dataset.effectiveMode = mode;
    return mode;
  }

  // --- position
  const topOffset = () => bar.offsetHeight + 6;
  const box = plain ? el => el.getBoundingClientRect() : el => el.firstChild.getBoundingClientRect();

  function findAnchor() {
    const top = topOffset();
    let lo = 0, hi = sents.length - 1, ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (box(sents[mid]).bottom > top) { ans = mid; hi = mid - 1; } else lo = mid + 1;
    }
    const el = sents[ans];
    return el ? { id: el.dataset.id, delta: box(el).top - top } : null;
  }

  function restore(a) {
    const el = a && byId.get(a.id);
    if (!el) return;
    const y = window.scrollY + box(el).top - topOffset() - (a.delta || 0);
    window.scrollTo(0, Math.max(0, y));
    lastY = turnY = window.scrollY;
  }

  function progressFrac() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return max > 0 ? Math.min(1, window.scrollY / max) : 1;
  }

  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (anchor) store.place.set(book.id, { section: section.id, anchor: anchor.id, delta: Math.round(anchor.delta) });
      store.progress.bump(book.id, section.id, progressFrac() > 0.97 ? 1 : progressFrac());
    }, 300);
  }

  function onScroll() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const y = window.scrollY;
      bar.classList.toggle('scrolled', y > 4);
      bar.style.setProperty('--p', progressFrac().toFixed(4));
      if (window.innerWidth !== lastW) return; // layout changing: keep the old anchor
      // Compare with where this scroll direction started, so slow scrolls (a few px per frame) count too.
      const dir = Math.sign(y - lastY);
      if (dir && dir !== Math.sign(lastY - turnY)) turnY = lastY;
      if (!overlayOpen() && !speech.bar) {
        if (y > 120 && y - turnY > 24) bar.classList.add('tucked');
        else if (turnY - y > 24 || y < 60) bar.classList.remove('tucked');
      }
      lastY = y;
      anchor = findAnchor();
      persist();
    });
  }

  function onResize() {
    if (window.innerWidth === lastW) return; // height-only: iOS toolbars, ignore
    const keep = anchor;
    requestAnimationFrame(() => {
      applyMode();
      document.dispatchEvent(new CustomEvent('layout'));
      restore(keep);
      lastW = window.innerWidth;
      anchor = keep;
    });
  }

  // --- current sentence and reveal
  function setCurrent(el, { focus = false } = {}) {
    if (cur === el) return;
    if (cur) { cur.classList.remove('cur'); cur.tabIndex = -1; }
    cur = el;
    if (el) {
      el.classList.add('cur');
      el.tabIndex = 0;
      if (focus) el.focus({ preventScroll: true });
    }
  }

  function ensureVisible(el, smooth = true) {
    const r = box(el);
    const top = topOffset() + 12;
    const bottom = window.innerHeight - 28;
    let dy = 0;
    if (r.top < top) dy = r.top - top;
    else if (r.bottom > bottom) dy = Math.min(r.bottom - bottom, r.top - top);
    if (dy) window.scrollBy({ top: dy, behavior: smooth && !reduced() ? 'smooth' : 'auto' });
  }

  function toggle(el, force) {
    const open = force ?? !el.classList.contains('open');
    if (open === el.classList.contains('open')) return;
    const en = el.querySelector('.en');
    if (open) {
      el.classList.add('open');
      const from = reduced() ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-0.3em)' };
      en.animate([from, { opacity: 1, transform: 'none' }], { duration: reduced() ? 150 : 180, easing: 'cubic-bezier(.2,.7,.2,1)' });
    } else {
      en.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110 }).onfinish = () => el.classList.remove('open');
    }
    if (hint) { hint.remove(); hint = null; store.save('hinted', true); }
  }

  function revealMode() {
    return document.body.dataset.effectiveMode === 'reveal';
  }

  // --- glosses
  function openGloss(gEl) {
    const sEl = gEl.closest('.s');
    const s = sentData.get(sEl.dataset.id);
    const g = s.glosses[+gEl.dataset.g];
    if (!g) return;
    article.querySelectorAll('.g.on').forEach(e => e.classList.remove('on'));
    const parts = [...sEl.querySelectorAll(`.g[data-g="${gEl.dataset.g}"]`)];
    parts.forEach(e => e.classList.add('on'));
    const key = `${g.lemma}|${g.meaning}`;
    const art = g.pos === 'noun' ? ARTICLE[g.gender] : '';
    const facts = [POS[g.pos] || g.pos];
    if (g.pos === 'noun') {
      facts[0] += `, ${GENDER[g.gender]}`;
      if (g.plural) facts.push(g.plural === '-' ? 'no plural' : `plural die ${g.plural}`);
    }
    const saveBtn = h('button', { class: 'btn quiet', type: 'button', 'aria-pressed': String(store.saved.has(key)) });
    const paintSave = () => {
      const on = store.saved.has(key);
      saveBtn.setAttribute('aria-pressed', String(on));
      saveBtn.innerHTML = (on ? icon.starOn : icon.star) + `<span>${on ? 'Saved' : 'Save word'}</span>`;
    };
    paintSave();
    saveBtn.addEventListener('click', () => {
      store.saved.toggle({
        key, lemma: g.lemma, article: art, pos: g.pos, plural: g.plural || '', meaning: g.meaning, note: g.note || '',
        text: g.text, de: s.de, en: s.en, book: book.id, section: section.id, sid: s.id, where: sectionLabel(section),
      });
      paintSave();
    });
    const surface = g.text.replace(/ … /g, ' … ');
    const card = h('div', { class: 'gl' },
      h('div', { class: 'gl-head' },
        h('span', { class: 'gl-lemma', lang: 'de' }, art && h('span', { class: 'gl-art' }, art + ' '), g.lemma),
        h('span', { class: 'gl-pos' }, facts.join(' · '))),
      surface !== g.lemma && h('div', { class: 'gl-form', lang: 'de' }, `in the text: ${surface}`),
      h('p', { class: 'gl-mean' }, g.meaning),
      g.note && h('p', { class: 'gl-note' }, g.note),
      h('div', { class: 'gl-act' }, saveBtn));
    const el = showOverlay(card, {
      anchor: gEl, label: `Note on ${g.lemma}`, passThrough: '.g',
      onClose: () => parts.forEach(e => e.classList.remove('on')),
    });
    if (el.classList.contains('sheet')) {
      el.style.maxHeight = '48dvh';
      // keep the word visible above the sheet
      requestAnimationFrame(() => {
        const r = gEl.getBoundingClientRect();
        const limit = window.innerHeight - el.offsetHeight - 16;
        if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit + 8, behavior: reduced() ? 'auto' : 'smooth' });
      });
    }
  }

  function openNote(n) {
    const html = (book.notes || {})[n.dataset.n];
    if (!html) return;
    n.classList.add('on');
    const short = window.innerHeight < 500; // landscape phone: a sheet has more room than a card by the number
    const el = showOverlay(h('div', { class: 'endnote', lang: book.lang, html }), {
      anchor: n, label: `Note ${n.textContent}`, passThrough: '.nref', onClose: () => n.classList.remove('on'),
      kind: short ? 'sheet' : 'auto',
    });
    if (el.classList.contains('sheet') && !short) el.style.maxHeight = '60dvh';
  }

  // --- events
  function onClick(e) {
    if (String(getSelection() || '').trim()) return;
    if (plain) {
      const n = e.target.closest('.nref');
      if (n) openNote(n);
      return;
    }
    const gEl = e.target.closest('.g');
    if (gEl && !document.body.classList.contains('no-gloss')) {
      openGloss(gEl);
      return;
    }
    const el = e.target.closest('.s');
    if (!el) return;
    setCurrent(el);
    if (revealMode()) toggle(el);
    if (speech.bar) speakFrom(el);
  }

  function step(dir) {
    if (!cur) {
      const a = findAnchor();
      setCurrent(a ? byId.get(a.id) : sents[0], { focus: true });
      ensureVisible(cur);
      return;
    }
    const i = sents.indexOf(cur) + dir;
    if (i < 0 || i >= sents.length) return;
    setCurrent(sents[i], { focus: true });
    ensureVisible(cur);
  }

  function onKey(e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayOpen()) return;
    const t = e.target;
    if (plain && t.classList && t.classList.contains('nref') && (e.key === 'Enter' || e.key === ' ')) {
      openNote(t);
      e.preventDefault();
      return;
    }
    const inControl = t.closest && t.closest('input, select, textarea, button, a, [contenteditable="true"]');
    if (inControl) return;
    if (plain && !['[', ']', 'Escape'].includes(e.key)) return; // let arrows and space scroll the page
    switch (e.key) {
      case 'ArrowDown': case 'ArrowRight': case 'j':
        step(1); e.preventDefault(); break;
      case 'ArrowUp': case 'ArrowLeft': case 'k':
        step(-1); e.preventDefault(); break;
      case 'Enter':
        if (!cur) step(0);
        if (cur && revealMode()) toggle(cur);
        e.preventDefault();
        break;
      case ' ':
        if (document.activeElement && document.activeElement.classList.contains('s')) {
          if (revealMode()) toggle(document.activeElement);
          e.preventDefault();
        }
        break;
      case '[':
        if (prev) location.hash = `#/b/${book.id}/${prev.id}`;
        break;
      case ']':
        if (next) location.hash = `#/b/${book.id}/${next.id}`;
        break;
      case 'Escape':
        setCurrent(null);
        break;
    }
  }

  // --- read aloud
  function speakFrom(el) {
    if (section.audio) { playFrom(el); return; }
    if (!('speechSynthesis' in window)) { toast('Read aloud isn’t available in this browser.'); return; }
    speech.token++;
    speechSynthesis.cancel();
    const tok = speech.token;
    if (!speech.bar) showSpeechBar();
    if (!germanVoice() && speechSynthesis.getVoices().length) toast('No German voice found, using the default voice.');
    const say = target => {
      if (tok !== speech.token) return;
      document.querySelectorAll('.s.speaking').forEach(x => x.classList.remove('speaking'));
      if (!target) { stopSpeech(); return; }
      speech.el = target;
      target.classList.add('speaking');
      ensureVisible(target);
      const u = new SpeechSynthesisUtterance(target.querySelector('.de').textContent);
      u.lang = 'de-DE';
      const v = germanVoice();
      if (v) u.voice = v;
      u.rate = 0.92;
      u.onend = () => { if (tok === speech.token) say(sents[sents.indexOf(target) + 1]); };
      u.onerror = ev => { if (tok === speech.token && !/interrupt|cancel/.test(ev.error)) stopSpeech(); };
      speechSynthesis.speak(u);
    };
    say(el);
    // Chrome desktop drops long utterances after ~15 s unless nudged.
    clearInterval(speech.keepAlive);
    if (/Chrome/.test(navigator.userAgent) && !/Android|Mobile/.test(navigator.userAgent)) {
      speech.keepAlive = setInterval(() => {
        if (speechSynthesis.speaking && !speech.paused) { speechSynthesis.pause(); speechSynthesis.resume(); }
      }, 10000);
    }
  }

  // Recorded reading: one file per letter, with the start and end time of each sentence.
  const spans = section.audio ? Object.entries(section.audio.spans).map(([id, [a, b]]) => ({ id, a, b })) : [];

  function markPlaying(t) {
    const sp = spans.find(x => t < x.b + 0.2) || spans[spans.length - 1];
    const el = sp && byId.get(sp.id);
    if (!el || el === speech.el) return;
    document.querySelectorAll('.s.speaking').forEach(x => x.classList.remove('speaking'));
    speech.el = el;
    el.classList.add('speaking');
    ensureVisible(el);
  }

  async function playFrom(el) {
    const tok = ++speech.token;
    const a = speech.audio || (speech.audio = new Audio());
    const start = section.audio.spans[el.dataset.id][0];
    if (!speech.bar) showSpeechBar();
    speech.paused = false;
    paintPause();
    const go = () => {
      if (tok !== speech.token) return;
      a.playbackRate = store.load('rate', 1);
      a.ontimeupdate = () => { if (tok === speech.token) markPlaying(a.currentTime); };
      a.onended = () => { if (tok === speech.token) stopSpeech(); };
      // Lock screen and headphone controls pause and play the element directly; keep the button in step.
      a.onplay = a.onpause = () => { if (tok === speech.token) { speech.paused = a.paused; paintPause(); } };
      a.currentTime = start;
      markPlaying(start);
      if (!speech.paused) a.play().catch(() => { if (tok === speech.token) stopSpeech(); });
    };
    const ready = speech.blobs.get(section.audio.src);
    if (ready && a.src === ready) { go(); return; }
    a.src = SILENT;
    a.play().catch(() => {});
    if (!ready) {
      const lbl = speech.bar.querySelector('.lbl');
      lbl.textContent = 'Loading…';
      try {
        // Fetched whole (so the service worker keeps a copy for offline), then played from memory.
        const blob = await fetch(section.audio.src).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); });
        if (!speech.blobs.has(section.audio.src)) speech.blobs.set(section.audio.src, URL.createObjectURL(blob));
      } catch {
        if (tok === speech.token) { stopSpeech(); toast('Couldn’t load the recording. Try again when you’re online.'); }
        return;
      }
      if (tok !== speech.token) return;
      lbl.textContent = 'Reading aloud';
    }
    a.addEventListener('loadedmetadata', go, { once: true });
    a.src = speech.blobs.get(section.audio.src);
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: sectionLabel(section), artist: book.author, album: book.title });
    }
  }

  let paintPause = () => {};

  function showSpeechBar() {
    const pause = iconButton('pause', 'Pause');
    paintPause = () => {
      pause.innerHTML = speech.paused ? icon.play : icon.pause;
      pause.setAttribute('aria-label', speech.paused ? 'Resume' : 'Pause');
      pause.title = pause.getAttribute('aria-label');
    };
    pause.addEventListener('click', () => {
      speech.paused = !speech.paused;
      if (section.audio) speech.paused ? speech.audio.pause() : speech.audio.play().catch(() => {});
      else if (speech.paused) speechSynthesis.pause(); else speechSynthesis.resume();
      paintPause();
    });
    let speed = null;
    if (section.audio) {
      // Each tap goes one step faster, wrapping round to the slowest. The pitch stays the same.
      const label = r => `${String(r).replace('0.', '.')}×`;
      speed = h('button', { class: 'ib rate', type: 'button', 'aria-label': 'Reading speed', title: 'Reading speed' }, label(store.load('rate', 1)));
      speed.addEventListener('click', () => {
        const r = RATES[(RATES.indexOf(store.load('rate', 1)) + 1) % RATES.length];
        store.save('rate', r);
        if (speech.audio) speech.audio.playbackRate = r;
        speed.textContent = label(r);
      });
    }
    const stop = iconButton('close', 'Stop reading');
    stop.addEventListener('click', stopSpeech);
    speech.bar = h('div', { class: 'speak-bar', role: 'region', 'aria-label': 'Read aloud' }, h('span', { class: 'lbl' }, 'Reading aloud'), speed, pause, stop);
    document.body.append(speech.bar);
    bar.classList.remove('tucked');
    document.dispatchEvent(new CustomEvent('speech', { detail: true }));
  }

  function toggleSpeech() {
    if (speech.bar) { stopSpeech(); return; }
    const a = findAnchor();
    speakFrom(cur && box(cur).bottom > topOffset() ? cur : a ? byId.get(a.id) : sents[0]);
  }

  // --- wire up
  article.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  const onFonts = () => restore(anchor);
  document.fonts && document.fonts.ready.then(() => { if (anchor) onFonts(); });

  applyMode();

  // initial position: deep link, saved place, or top
  const saved = store.place.get(book.id);
  requestAnimationFrame(() => {
    if (focusId && byId.get(focusId)) {
      const el = byId.get(focusId);
      setCurrent(el);
      const r = box(el);
      window.scrollTo(0, window.scrollY + r.top - window.innerHeight * 0.3);
    } else if (saved && saved.section === section.id && byId.get(saved.anchor)) {
      restore({ id: saved.anchor, delta: saved.delta });
    } else {
      window.scrollTo(0, 0);
    }
    anchor = findAnchor();
    lastY = turnY = window.scrollY;
    bar.style.setProperty('--p', progressFrac().toFixed(4));
    store.place.set(book.id, { section: section.id, anchor: anchor && anchor.id, delta: anchor ? Math.round(anchor.delta) : 0 });
  });

  return {
    toggleSpeech,
    applySettings(next) {
      const keep = anchor;
      settings = next;
      applyMode();
      requestAnimationFrame(() => restore(keep));
    },
    relayout() {
      const keep = anchor;
      applyMode();
      requestAnimationFrame(() => restore(keep));
    },
    destroy() {
      stopSpeech();
      clearTimeout(saveTimer);
      if (anchor) store.place.set(book.id, { section: section.id, anchor: anchor.id, delta: Math.round(anchor.delta) });
      article.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      bar.classList.remove('tucked');
      document.body.classList.remove('m-reveal', 'm-interleaved', 'm-parallel', 'm-plain');
      delete document.body.dataset.effectiveMode;
    },
  };
}
