"""Turn Project Gutenberg's transcription of Siddhartha (1922) into structured sections.

Reads  sources/fischer-1922/raw/pg2499.txt
Writes sources/fischer-1922/structured.json  (same shape as sources/insel-1929/structured.json)
       sources/fischer-1922/text.txt          (plain reading text, for humans and diffing)

Gutenberg has straight quotes and "--" for dashes. The 1922 print has „…“, ‚…‘ and spaced dashes, so
those are restored here. Differences from the scan are in CORRECTIONS and EMENDATIONS.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'sources' / 'fischer-1922'

CHAPTERS = ['DER SOHN DES BRAHMANEN', 'BEI DEN SAMANAS', 'GOTAMA', 'ERWACHEN', 'KAMALA',
            'BEI DEN KINDERMENSCHEN', 'SANSARA', 'AM FLUSSE', 'DER FÄHRMANN', 'DER SOHN', 'OM', 'GOVINDA']
# The dedication that opens each part, as printed (Gutenberg runs the second one into the part title).
DEDICATIONS = {'DER SOHN DES BRAHMANEN': 'Romain Rolland dem verehrten Freunde gewidmet',
               'KAMALA': 'Wilhelm Gundert meinem Vetter in Japan gewidmet'}
# Gutenberg transcription errors, corrected to the 1922 print (checked on the scan; see sources/README.md).
# Each must match exactly once.
CORRECTIONS = [
    ('der All-Eine?', 'der Alleine?'),
    ('Name des Brahman ist Satyam', 'Name des Brahman ist satyam'),
    ('fastete acht und zwanzig Tage', 'fastete achtundzwanzig Tage'),
    ('alt zu worden', 'alt zu werden'),
    ('gefürchtet, einer könnte', 'gefürchtet, Einer könnte'),
    ('von den andern das Ihre', 'von den andern das ihre'),
    ('vielerlei Menschen kennengelernt', 'vielerlei Menschen kennen gelernt'),
    ('Menschen und Gegenden kennengelernt', 'Menschen und Gegenden kennen gelernt'),
    ('Sorgen lang weilte', 'Sorgen langweilte'),
    ('den überlegenen gespielt', 'den Überlegenen gespielt'),
    ('erwartet? War er nicht', 'erwartet? war er nicht'),
    ('Er merkte nur, dass jene', 'Er merkte nur, daß jene'),  # see EMENDATIONS
    ('es ist der selbe', 'es ist derselbe'),
    ('das Zuhören verstehen. Und keinen', 'das Zuhören verstehen, und keinen'),
    ('Hindernis hinweg zubringen', 'Hindernis hinweg zu bringen'),
    ('Vasudeva zu Ihm trat', 'Vasudeva zu ihm trat'),
    ('von den Jungeren Mönchen', 'von den jüngeren Mönchen'),
    ('Er kam zum Flüsse', 'Er kam zum Flusse'),
    ('um überfahrt', 'um Überfahrt'),
    ('über unser Torheit', 'über unsre Torheit'),
    ('vom Erdbodene', 'vom Erdboden'),
    ('ihr entschlafenes Gesicht', 'ihr entschlafnes Gesicht'),
    ('sonderbar und verblödet‘ schienen', 'sonderbar und verblödet schienen'),
    ('dies ‚Einst‘ ist', 'dies „Einst“ ist'),
    ('als wollte er sagen; „Siehst', 'als wollte er sagen: „Siehst'),
    ('durch die Luft, und schwankt', 'durch die Luft; und schwankt'),
    ('umspannte ihn: freute', 'umspannte ihn, freute'),
    ('nicht nur seine Augen; auch', 'nicht nur seine Augen, auch'),
    ('dies ist ein Heiliger. Einzig', 'dies ist ein Heiliger! Einzig'),
    ('völlig besitzlos?“,', 'völlig besitzlos?“'),
    ('an ihr Herz gezogen sich', 'an ihr Herz gezogen, sich'),
    ('das schon, lange sich', 'das schon lange sich'),
    ('Ich lobe dich, Siddharta,', 'Ich lobe dich, Siddhartha,'),  # see EMENDATIONS
    ('mit Grasseilen zuzammen', 'mit Grasseilen zusammen'),  # see EMENDATIONS
]
# Printer's errors in the 1922 print, corrected in the reading text. Gutenberg mostly has the reading already;
# where it kept the misprint, CORRECTIONS above fixes it.
# (printed, reading, note); the reading must match exactly once.
EMENDATIONS = [
    ('zu nähren, Er hatte', 'zu nähren. Er hatte', 'Der Sohn des Brahmanen: the print has a comma before "Er".'),
    ('Er merkte nur, das jene', 'Er merkte nur, daß jene', 'Sansara: the print has "das" (Gutenberg: "dass").'),
    ('Ich lobe dich, Siddharta,', 'Ich lobe dich, Siddhartha,', 'Am Flusse: the print has "Siddharta".'),
    ('den Ekel ertragen, die Lehre, die Sinnlosigkeit', 'den Ekel ertragen, die Leere, die Sinnlosigkeit',
     'Am Flusse: the print has "Lehre" (teaching); the list of emptiness, Ekel and Sinnlosigkeit needs "Leere".'),
    ('Siddhartha saß und und sah', 'Siddhartha saß und sah', 'Der Fährmann: "und" is printed twice across a line break.'),
    ('mit Grasseilen zuzammen', 'mit Grasseilen zusammen', 'Der Sohn: the print has "zu-zammen" across a line break.'),
    ('entfernt vom Flusse wohne', 'entfernt vom Hain am Flusse wohne',
     'Govinda: the print has "vom Flusse" (a ferryman living a day away from the river); Gutenberg has "vom Hain am Flusse".'),
]


def typography(t):
    t = re.sub(r'\s*--"$', ' –“', t)  # a dash that ends a quotation
    t = re.sub(r'\s*--\s*', ' – ', t)
    t = re.sub(r'(^|[\s(–])"', r'\1„', t)
    t = t.replace('"', '“')
    t = re.sub(r"(?<=\w)'(?=\w)", '’', t)  # apostrophe: Vishnu’s
    t = re.sub(r"(^|[\s(–])'", r'\1‚', t)
    return t.replace("'", '‘')


def main():
    raw = (SRC / 'raw' / 'pg2499.txt').read_text(encoding='utf-8').replace('\r\n', '\n')
    body = raw.split('*** START OF THE PROJECT GUTENBERG EBOOK')[1].split('*** END OF THE PROJECT GUTENBERG EBOOK')[0]
    body = body.split('\nDER SOHN DES BRAHMANEN\n', 1)[1]
    sections, sec = [], None
    for chunk in re.split(r'\n\s*\n', '\nDER SOHN DES BRAHMANEN\n' + body):
        text = ' '.join(chunk.split())
        if not text or text.startswith(('ZWEITER TEIL', 'Wilhelm Gundert', 'meinem Vetter')):
            continue
        if text in CHAPTERS:
            sec = {'title': text, 'blocks': []}
            if text in DEDICATIONS:
                sec['blocks'].append({'type': 'dedication', 'text': DEDICATIONS[text]})
            sections.append(sec)
            continue
        sec['blocks'].append({'type': 'p', 'text': typography(text)})
    if [s['title'] for s in sections] != CHAPTERS:
        raise SystemExit(f'chapters found: {[s["title"] for s in sections]}')

    def replace_once(old, new):
        hits = [b for s in sections for b in s['blocks'] if old in b['text']]
        if len(hits) != 1 or hits[0]['text'].count(old) != 1:
            raise SystemExit(f'{old!r} matched {len(hits)} blocks')
        hits[0]['text'] = hits[0]['text'].replace(old, new)

    for old, new in CORRECTIONS:
        replace_once(old, new)
    applied = []
    for printed, reading, why in EMENDATIONS:
        replace_once(reading, reading)  # Gutenberg already has the reading
        applied.append({'printed': printed, 'reading': reading, 'note': why})

    out = {'edition': 'S. Fischer Verlag, Berlin, 1922', 'emendations': applied, 'sections': sections}
    (SRC / 'structured.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    txt = []
    for s in sections:
        txt.append(f'=== {s["title"]}')
        txt += [f'[{b["type"]}] {b["text"]}' for b in s['blocks']]
        txt.append('')
    (SRC / 'text.txt').write_text('\n'.join(txt), encoding='utf-8')
    n = sum(len(s['blocks']) for s in sections)
    print(f'{len(sections)} chapters, {n} blocks')
    left = [m for s in sections for b in s['blocks'] for m in re.findall(r'.{15}[„“‚‘"\'].{15}', b['text'])]
    print(f'{len(left)} quote marks to eyeball in text.txt')


if __name__ == '__main__':
    main()
