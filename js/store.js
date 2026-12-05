// localStorage can throw (private mode, quota, disabled storage), so every access is guarded.
const PREFIX = 'pr:v1:';

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Not fatal: the app still works, it just won't remember.
  }
}

const DEFAULT_SETTINGS = {
  theme: 'auto',      // auto | light | sepia | dark
  size: 0,            // step index, see SIZE_STEPS
  face: 'source',     // source | garamond
  mode: 'reveal',     // reveal | interleaved | parallel
  glossMarks: true,
  sidebar: true,
};

export const SIZE_STEPS = [-3, -2, -1, 0, 1, 2, 3, 4];

export function getSettings() {
  return { ...DEFAULT_SETTINGS, ...load('settings', {}) };
}

export function setSettings(patch) {
  const next = { ...getSettings(), ...patch };
  save('settings', next);
  return next;
}

export const place = {
  get: bookId => load('place:' + bookId, null),
  set: (bookId, value) => save('place:' + bookId, { ...value, ts: Date.now() }),
};

export const progress = {
  get: bookId => load('progress:' + bookId, {}),
  bump(bookId, sectionId, frac) {
    const all = progress.get(bookId);
    const f = Math.max(0, Math.min(1, frac));
    if ((all[sectionId] || 0) < f) {
      all[sectionId] = Math.round(f * 100) / 100;
      save('progress:' + bookId, all);
    }
  },
};

export const saved = {
  all: () => load('saved', []),
  has: key => saved.all().some(w => w.key === key),
  toggle(word) {
    const list = saved.all();
    const i = list.findIndex(w => w.key === word.key);
    if (i >= 0) list.splice(i, 1);
    else list.unshift({ ...word, savedAt: Date.now() });
    save('saved', list);
    return i < 0;
  },
  remove(key) {
    save('saved', saved.all().filter(w => w.key !== key));
  },
};
