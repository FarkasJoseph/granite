"""Split the structured source into sentences with stable ids.

Reads  sources/insel-1929/structured.json
Writes data/build/rilke-briefe.de.json

Splits only at real sentence ends: . ! ? (plus any closing quote or bracket) followed by a space and a
capital letter or an opening quote. Semicolons, colons and dashes never split. Hard check: joining a
paragraph's sentences with single spaces gives back the paragraph text exactly.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'sources' / 'insel-1929' / 'structured.json'
OUT = ROOT / 'data' / 'build' / 'rilke-briefe.de.json'

MONTHS = 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split()
# Tokens ending in a period that don't end a sentence.
ABBREV = {'z.', 'Z.', 'd.', 'h.', 'v.', 'B.', 'usw.', 'etc.', 'Prof.', 'Dr.', 'St.'}
# Hand fixes: a boundary is identified by the text just before and just after it.
NO_SPLIT = []
FORCE_SPLIT = []

SECTIONS = [
    dict(id='intro', numeral='', title='Einleitung', titleEn='Introduction', by='Franz Xaver Kappus',
         place='Berlin', dateEn='June 1929', date='1929-06'),
    dict(id='l1', numeral='I', place='Paris', date='1903-02-17', dateEn='17 February 1903'),
    dict(id='l2', numeral='II', place='Viareggio bei Pisa', date='1903-04-05', dateEn='5 April 1903'),
    dict(id='l3', numeral='III', place='Viareggio bei Pisa', date='1903-04-23', dateEn='23 April 1903'),
    dict(id='l4', numeral='IV', place='Worpswede bei Bremen', date='1903-07-16', dateEn='16 July 1903'),
    dict(id='l5', numeral='V', place='Rom', date='1903-10-29', dateEn='29 October 1903'),
    dict(id='l6', numeral='VI', place='Rom', date='1903-12-23', dateEn='23 December 1903'),
    dict(id='l7', numeral='VII', place='Rom', date='1904-05-14', dateEn='14 May 1904'),
    dict(id='l8', numeral='VIII', place='Borgeby gård, Schweden', date='1904-08-12', dateEn='12 August 1904'),
    dict(id='l9', numeral='IX', place='Furuborg, Jonsered, Schweden', date='1904-11-04', dateEn='4 November 1904'),
    dict(id='l10', numeral='X', place='Paris', date='1908-12-26', dateEn='26 December 1908'),
]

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
            elif t in ('dateline', 'salutation', 'heading'):
                blocks.append({'type': t, 'sentences': [sent(b['text'])]})
            elif t in ('verse', 'closing'):
                blocks.append({'type': t, 'sentences': [sent(l) for l in b['lines']]})
            else:
                raise SystemExit(f'unknown block type {t}')
        total += n
        sections.append({**meta, 'blocks': blocks})

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({'id': 'rilke-briefe', 'emendations': src['emendations'], 'sections': sections},
                              ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{total} sentences in {len(sections)} sections; join check passed for every paragraph')
    for r in review:
        print('REVIEW', r)


if __name__ == '__main__':
    main()
