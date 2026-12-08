// Small DOM helpers, icons, and the one overlay (popover or bottom sheet) the app shows at a time.

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const svg = body => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icon = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  next: svg('<path d="M9 5l7 7-7 7"/>'),
  text: svg('<path d="M3 18L8 6l5 12M4.6 14h6.8"/><path d="M15 18l3.5-8 3.5 8M16.1 15.5h4.8"/>'),
  side: svg('<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M9 4.5v15"/>'),
  speak: svg('<path d="M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>'),
  pause: svg('<path d="M9 6v12M15 6v12"/>'),
  play: svg('<path d="M8 5.5v13l10.5-6.5z"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  star: svg('<path d="M12 3.8l2.5 5.2 5.6.7-4.1 3.9 1 5.6L12 16.5l-5 2.7 1-5.6-4.1-3.9 5.6-.7z"/>'),
  starOn: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.8l2.5 5.2 5.6.7-4.1 3.9 1 5.6L12 16.5l-5 2.7 1-5.6-4.1-3.9 5.6-.7z"/></svg>',
  saved: svg('<path d="M6.5 4h11v16l-5.5-4-5.5 4z"/>'),
  download: svg('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>'),
  trash: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>'),
};

export function iconButton(name, label, attrs = {}) {
  return h('button', { class: 'ib', type: 'button', 'aria-label': label, title: label, html: icon[name], ...attrs });
}

// ---------- Overlay ----------

let cur = null;

export function overlayOpen() {
  return !!cur;
}

export function closeOverlay(fromHistory = false) {
  if (!cur) return;
  const { el, scrim, onClose, restoreFocus } = cur;
  cur = null;
  el.remove();
  scrim.remove();
  window.removeEventListener('scroll', reposition, true);
  onClose && onClose();
  if (restoreFocus && document.contains(restoreFocus)) restoreFocus.focus({ preventScroll: true });
  if (!fromHistory && history.state && history.state.ov) history.back();
}

window.addEventListener('popstate', () => {
  if (cur) closeOverlay(true);
});

// Phones get a bottom sheet; anything 600px or wider gets a popover pointing at the anchor.
export function showOverlay(content, { anchor, label, onClose, kind = 'auto', passThrough } = {}) {
  closeOverlay(true);
  const asPopover = kind === 'popover' || (kind === 'auto' && anchor && window.innerWidth >= 600);
  const scrim = h('div', { class: 'scrim' + (asPopover ? ' clear' : '') });
  const close = iconButton('close', 'Close', { class: 'ib x' });
  close.addEventListener('click', () => closeOverlay());
  const body = asPopover ? h('div', { class: 'pop-body' }, content) : content;
  const el = h('div', { class: asPopover ? 'pop' : 'sheet', role: 'dialog', 'aria-label': label || 'Details', 'aria-modal': 'true', tabindex: '-1' }, close, body);
  if (!asPopover && kind !== 'sheet-tall') el.style.maxHeight = 'min(82dvh, 82vh)';
  scrim.addEventListener('click', e => {
    // A tap outside closes; if it landed on something that opens its own overlay (another gloss word), pass it on.
    closeOverlay();
    if (passThrough) {
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const target = under && under.closest(passThrough);
      if (target) target.click();
    }
  });
  document.body.append(scrim, el);
  cur = { el, scrim, anchor, onClose, asPopover, restoreFocus: document.activeElement };
  if (!(history.state && history.state.ov)) history.pushState({ ov: true }, '');
  if (asPopover) {
    el.append(h('span', { class: 'arrow' }));
    reposition();
    window.addEventListener('scroll', reposition, true);
    body.addEventListener('scroll', () => el.classList.toggle('at-end', body.scrollTop + body.clientHeight >= body.scrollHeight - 4), { passive: true });
  } else if (anchor) {
    // keep what was tapped in sight above the sheet
    const hidden = anchorRect(anchor).bottom + 12 - (window.innerHeight - el.offsetHeight);
    if (hidden > 0) window.scrollBy(0, hidden);
  }
  el.focus({ preventScroll: true });
  return el;
}

function anchorRect(anchor) {
  const rects = anchor.getClientRects();
  return rects.length ? rects[0] : anchor.getBoundingClientRect();
}

function reposition(e) {
  if (!cur || !cur.asPopover || !cur.anchor) return;
  const { el, anchor } = cur;
  if (e && e.target instanceof Node && el.contains(e.target)) return; // scrolling inside the card
  const r = anchorRect(anchor);
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const w = el.offsetWidth;
  const gap = 12;
  const minTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar-h')) || 56;
  // Put the card on the side where it fits; if neither side fits (short landscape phones), use the roomier
  // side and let the card's contents scroll.
  const body = el.querySelector('.pop-body');
  const chrome = el.offsetHeight - body.clientHeight;
  const ht = chrome + body.scrollHeight;
  const roomBelow = vh - 12 - (r.bottom + gap);
  const roomAbove = r.top - gap - minTop;
  const below = ht <= roomBelow || (ht > roomAbove && roomBelow >= roomAbove);
  const room = Math.max(below ? roomBelow : roomAbove, 120);
  body.style.maxHeight = ht > room ? `${room - chrome}px` : '';
  el.classList.toggle('scrolls', ht > room);
  const top = below ? r.bottom + gap : r.top - gap - Math.min(ht, room);
  const left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), vw - w - 12);
  el.style.top = `${Math.round(top)}px`;
  el.style.left = `${Math.round(left)}px`;
  el.classList.toggle('below', below);
  el.classList.toggle('above', !below);
  const arrow = el.querySelector('.arrow');
  arrow.style.left = `${Math.round(Math.min(Math.max(14, r.left + r.width / 2 - left - 7), w - 28))}px`;
  if (r.bottom < 0 || r.top > vh) closeOverlay();
}

window.addEventListener('resize', () => {
  if (cur && cur.asPopover) closeOverlay();
});

export function toast(msg, ms = 2200) {
  const t = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}
