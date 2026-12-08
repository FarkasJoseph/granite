"""Validate translation files in <build>/en/<section>.json against the German.

Usage: python tools/check_translation.py [book] [section ...]   (default: rilke-briefe, every section that
has a file; books are in tools/books.py)

Each file: {"section": "l1", "sentences": [{"id", "en", "glosses": [...]}, ...]} in German order.
Exits non-zero and lists every problem it finds.
"""
import json
import re
import sys

from books import ROOT, from_argv

BOOK_ID, _, BUILD = from_argv()
DE = BUILD / f'{BOOK_ID}.de.json'
EN = BUILD / 'en'
POS = {'noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'particle', 'phrase', 'num'}
GLOSS_KEYS = {'text', 'lemma', 'pos', 'gender', 'plural', 'meaning', 'note'}
WORD = re.compile(r'[\wÄÖÜäöüß]', re.UNICODE)


def find_word(s, w, start):
    i = s.find(w, start)
    while i >= 0:
        before = s[i - 1] if i > 0 else ''
        after = s[i + len(w)] if i + len(w) < len(s) else ''
        if not (before and WORD.match(before)) and not (after and WORD.match(after)):
            return i
        i = s.find(w, i + 1)
    return -1


def gloss_span(de, text):
    """Character ranges of a gloss's parts in the sentence, or None if a part is missing."""
    spans, pos = [], 0
    for part in text.split(' … '):
        i = find_word(de, part, pos)
        if i < 0:
            return None
        spans.append((i, i + len(part)))
        pos = i + len(part)
    return spans


def check_section(sec):
    problems = []
    path = EN / f'{sec["id"]}.json'
    if not path.exists():
        return [f'{sec["id"]}: missing {path.relative_to(ROOT)}']
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
    except json.JSONDecodeError as e:
        return [f'{sec["id"]}: invalid JSON: {e}']
    de = [s for b in sec['blocks'] for s in b['sentences']]
    en = data.get('sentences', [])
    if [s['id'] for s in de] != [s.get('id') for s in en]:
        missing = [s['id'] for s in de if s['id'] not in {x.get('id') for x in en}]
        extra = [x.get('id') for x in en if x.get('id') not in {s['id'] for s in de}]
        problems.append(f'{sec["id"]}: ids differ from German (count {len(de)} vs {len(en)}; missing {missing[:8]}, extra {extra[:8]})')
    by_id = {x.get('id'): x for x in en}
    for s in de:
        x = by_id.get(s['id'])
        if not x:
            continue
        sid = s['id']
        e = (x.get('en') or '').strip()
        if not e:
            problems.append(f'{sid}: empty en')
        if '—' in e:
            problems.append(f'{sid}: em dash in English (use " – ")')
        if re.search(r'["\']', e.replace('’', '')) and not re.search(r'[“”‘’]', e):
            problems.append(f'{sid}: straight quotes in English (use curly)')
        gl = x.get('glosses')
        if not isinstance(gl, list):
            problems.append(f'{sid}: glosses must be a list')
            continue
        if len(gl) > 4:
            problems.append(f'{sid}: {len(gl)} glosses (max 4)')
        spans = []
        for g in gl:
            extra = set(g) - GLOSS_KEYS
            if extra:
                problems.append(f'{sid}: gloss {g.get("text")!r} has unknown keys {sorted(extra)}')
            for k in ('text', 'lemma', 'pos', 'meaning'):
                if not str(g.get(k) or '').strip():
                    problems.append(f'{sid}: gloss {g.get("text")!r} missing {k}')
            if g.get('pos') not in POS:
                problems.append(f'{sid}: gloss {g.get("text")!r} bad pos {g.get("pos")!r}')
            if g.get('pos') == 'noun' and g.get('gender') not in ('m', 'f', 'n'):
                problems.append(f'{sid}: noun gloss {g.get("text")!r} needs gender m/f/n')
            if g.get('pos') != 'noun' and 'gender' in g:
                problems.append(f'{sid}: non-noun gloss {g.get("text")!r} has gender')
            if g.get('note') and len(g['note']) > 220:
                problems.append(f'{sid}: gloss {g.get("text")!r} note too long ({len(g["note"])})')
            sp = gloss_span(s['de'], g.get('text', ''))
            if sp is None:
                problems.append(f'{sid}: gloss text {g.get("text")!r} not found as whole word(s) in German')
            else:
                spans.extend(sp)
        spans.sort()
        for a, b in zip(spans, spans[1:]):
            if b[0] < a[1]:
                problems.append(f'{sid}: overlapping glosses at {s["de"][b[0]:b[1]]!r}')
    return problems


def main():
    book = json.loads(DE.read_text(encoding='utf-8'))
    wanted = set(sys.argv[1:])
    secs = [s for s in book['sections'] if (s['id'] in wanted if wanted else (EN / f'{s["id"]}.json').exists())]
    problems = []
    n = 0
    for sec in secs:
        problems += check_section(sec)
        n += sum(len(b['sentences']) for b in sec['blocks'])
    for p in problems:
        print('PROBLEM', p)
    print(f'checked {len(secs)} sections, {n} sentences: {len(problems)} problems')
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
