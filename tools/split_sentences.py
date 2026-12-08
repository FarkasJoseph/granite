"""Split a book's structured source into sentences with stable ids.

Usage: python tools/split_sentences.py [book]   (default rilke-briefe; books are in tools/books.py)
Reads  the book's structured source, e.g. sources/insel-1929/structured.json
Writes <build>/<book>.de.json, e.g. data/build/rilke-briefe.de.json

Splits only at real sentence ends: . ! ? (plus any closing quote or bracket) followed by a space and a
capital letter or an opening quote. Semicolons, colons and dashes never split. Hard check: joining a
paragraph's sentences with single spaces gives back the paragraph text exactly.
"""
import json
import re

from books import ROOT, from_argv

BOOK_ID, CFG, BUILD = from_argv()
SRC = ROOT / CFG['source']
OUT = BUILD / f'{BOOK_ID}.de.json'

MONTHS = 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split()
ABBREV = CFG['abbrev']
# Hand fixes: a boundary is identified by the text just before and just after it.
NO_SPLIT = CFG.get('no_split', [])
FORCE_SPLIT = CFG.get('force_split', [])
SECTIONS = CFG['sections']

BOUNDARY = re.compile(r'([.!?](?:\.\.)?[“‘)]*(?: –)?) (?=[A-ZÄÖÜ„‚(])')


def split_para(text, review):
    out, start = [], 0
    for m in BOUNDARY.finditer(text):
        end = m.end(1)
        before = text[start:end]
        after = text[m.end():]
        last = before.rsplit(' ', 1)[-1]
        nxt = after.split(' ', 1)[0]
        ctx = (before[-25:], after[:25])
        if any(b in before[-40:] and a in after[:40] and before.endswith(b) and after.startswith(a) for b, a in NO_SPLIT):
            continue
        if last in ABBREV or re.fullmatch(r'[A-ZÄÖÜ]\.', last):
            continue
        if re.match(r'\([a-zäöüß]', after):
            continue  # a parenthesis that opens in lowercase continues the sentence
        if re.fullmatch(r'\d+\.', last) and nxt.strip(',.') in MONTHS:
            continue
        if re.fullmatch(r'\d+\.', last):
            review.append(('after number', *ctx))
        out.append(text[start:end])
        start = m.end()
    out.append(text[start:])
    # forced splits
    for b, a in FORCE_SPLIT:
        for i, s in enumerate(out):
            j = s.find(b + ' ' + a)
            if j >= 0:
                k = j + len(b)
                out[i:i + 1] = [s[:k], s[k + 1:]]
                break
    return out


def norm(s):
    return re.sub(r'\s+', ' ', s).strip()


def main():
    src = json.loads(SRC.read_text(encoding='utf-8'))
    review = []
    sections = []
    total = 0
    if len(SECTIONS) != len(src['sections']):
        raise SystemExit(f'{len(SECTIONS)} sections in tools/books.py, {len(src["sections"])} in the source')
    for meta, sec in zip(SECTIONS, src['sections']):
        n = 0
        blocks = []

        def sent(de):
            nonlocal n
            n += 1
            return {'id': f'{meta["id"]}.{n:03d}', 'de': de}

        for b in sec['blocks']:
            t = b['type']
            if t == 'heading' and meta['id'] == 'intro':
                continue  # the section title
            if t == 'p':
                parts = split_para(b['text'], review)
                if norm(' '.join(parts)) != norm(b['text']):
                    raise SystemExit(f'join check failed in {meta["id"]}: {b["text"][:60]}')
                blocks.append({'type': 'p', 'sentences': [sent(p) for p in parts]})
            elif t in ('dateline', 'salutation', 'heading', 'dedication'):
                blocks.append({'type': t, 'sentences': [sent(b['text'])]})
            elif t in ('verse', 'closing'):
                blocks.append({'type': t, 'sentences': [sent(l) for l in b['lines']]})
            else:
                raise SystemExit(f'unknown block type {t}')
        total += n
        sections.append({**meta, 'blocks': blocks})

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({'id': BOOK_ID, 'emendations': src['emendations'], 'sections': sections},
                              ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{total} sentences in {len(sections)} sections; join check passed for every paragraph')
    for r in review:
        print('REVIEW', r)


if __name__ == '__main__':
    main()
