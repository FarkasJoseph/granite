"""Merge a book's German sentences and English translation into the app's data files.

Usage: python tools/build_book.py [book]   (default rilke-briefe; books are in tools/books.py)
Reads  <build>/<book>.de.json, <build>/en/<section>.json
Writes data/books/<book>.json, and the book's entry in data/library.json
"""
import json
import sys

from books import ROOT, from_argv

BOOK_ID, CFG, BUILD = from_argv()
BOOK = {'id': BOOK_ID, **CFG['meta'], 'lang': 'de'}
LIBRARY_EXTRA = CFG['library']


def main():
    de = json.loads((BUILD / f'{BOOK_ID}.de.json').read_text(encoding='utf-8'))
    allow_missing = '--allow-missing' in sys.argv
    sections = []
    for sec in de['sections']:
        path = BUILD / 'en' / f'{sec["id"]}.json'
        en = {}
        if path.exists():
            en = {x['id']: x for x in json.loads(path.read_text(encoding='utf-8'))['sentences']}
        elif not allow_missing:
            raise SystemExit(f'missing translation {path}')
        blocks = []
        for b in sec['blocks']:
            sents = []
            for s in b['sentences']:
                x = en.get(s['id'], {})
                sents.append({'id': s['id'], 'de': s['de'], 'en': x.get('en', ''), 'glosses': x.get('glosses', [])})
            blocks.append({'type': b['type'], 'sentences': sents})
        meta = {k: v for k, v in sec.items() if k != 'blocks'}
        sections.append({**meta, 'blocks': blocks})

    # Recordings from tools/tts_render.py, if they've been made: the file and each sentence's start and end.
    timings = ROOT / 'data' / 'build' / 'audio' / f'{BOOK_ID}.timings.json'
    if timings.exists():
        audio = json.loads(timings.read_text(encoding='utf-8'))
        for sec in sections:
            if sec['id'] in audio:
                sec['audio'] = audio[sec['id']]

    book = {**BOOK, 'emendations': de['emendations'], 'sections': sections}
    out = ROOT / 'data' / 'books' / f'{BOOK["id"]}.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(book, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    labels = {s['id']: (f'Letter {s["numeral"]}' if s['numeral'] else s['titleEn']) for s in sections}
    entry = {
        'id': BOOK['id'], 'title': BOOK['title'], 'titleEn': BOOK['titleEn'], 'author': BOOK['author'],
        'lang': BOOK['lang'], **LIBRARY_EXTRA, 'sections': len(sections), 'sectionLabels': labels,
    }
    lib_path = ROOT / 'data' / 'library.json'
    lib = json.loads(lib_path.read_text(encoding='utf-8')) if lib_path.exists() else []
    ids = [b['id'] for b in lib]
    if BOOK['id'] in ids:
        lib[ids.index(BOOK['id'])] = entry
    else:  # after the other German books
        lib.insert(sum(1 for b in lib if b.get('kind') != 'plain'), entry)
    lib_path.write_text(json.dumps(lib, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')
    n = sum(len(b['sentences']) for s in sections for b in s['blocks'])
    print(f'wrote {out.relative_to(ROOT)} ({out.stat().st_size // 1024} KB, {n} sentences) and data/library.json')


if __name__ == '__main__':
    main()
