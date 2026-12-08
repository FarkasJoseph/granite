"""Merge the German sentences and the English translation into the app's data files.

Reads  data/build/rilke-briefe.de.json, data/build/en/<section>.json
Writes data/books/rilke-briefe.json, data/library.json
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
BUILD = ROOT / 'data' / 'build'

BOOK = {
    'id': 'rilke-briefe',
    'title': 'Briefe an einen jungen Dichter',
    'titleEn': 'Letters to a Young Poet',
    'author': 'Rainer Maria Rilke',
    'years': '1903–1908',
    'lang': 'de',
    'about': 'German text from the Insel-Verlag edition, Leipzig 1929, with its original spelling. '
             'The English translation and word notes were made for this app.',
    'source': {
        'edition': 'Insel-Verlag, Leipzig, 1929 (Insel-Bücherei 406), printing of the 101st–120th thousand',
        'url': 'https://monoskop.org/images/5/57/Rilke_Rainer_Maria_Briefe_an_einen_jungen_Dichter.pdf',
        'fetched': '2026-12-05',
        'crossCheck': 'https://www.rilke.de/briefe/',
    },
}

LIBRARY_EXTRA = {
    'authorShort': 'Rilke',
    'year': 1929,
    'blurb': 'Kappus’s introduction and ten letters',
}


def main():
    de = json.loads((BUILD / 'rilke-briefe.de.json').read_text(encoding='utf-8'))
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
    timings = BUILD / 'audio' / f'{BOOK["id"]}.timings.json'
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
    others = [b for b in json.loads(lib_path.read_text(encoding='utf-8')) if b['id'] != BOOK['id']] if lib_path.exists() else []
    lib_path.write_text(json.dumps([entry] + others, ensure_ascii=False, indent=1), encoding='utf-8')
    n = sum(len(b['sentences']) for s in sections for b in s['blocks'])
    print(f'wrote {out.relative_to(ROOT)} ({out.stat().st_size // 1024} KB, {n} sentences) and data/library.json')


if __name__ == '__main__':
    main()
