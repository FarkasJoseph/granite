"""Turn the page-by-page transcription of the 1929 Insel edition into structured sections.

Reads  sources/insel-1929/pages.json   (one string per scan page, printed lines kept)
Writes sources/insel-1929/structured.json
       sources/insel-1929/text.txt      (plain reading text, for humans and diffing)
       and prints every line-end hyphen join so they can be reviewed.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'sources' / 'insel-1929'

# Hyphenated compounds whose second part starts lowercase, so the uppercase rule below misses them.
KEEP_HYPHEN = {'ästhetisch-kritische'}
# Printer's errors in the 1929 edition, corrected in the reading text. Each must match exactly once.
EMENDATIONS = [
    ('einen Streiten, auf dem', 'einen Streifen, auf dem',
     'p. 46 (Letter VIII): the print has "Streiten"; the sense ("a strip they walk up and down on") needs "Streifen".'),
]


def join_lines(lines, joins):
    out = ''
    for line in lines:
        if not out:
            out = line
            continue
        if out.endswith('-') and len(out) > 1 and out[-2].isalpha():
            head = out.rsplit(' ', 1)[-1]
            tail = line.split(' ', 1)[0]
            if line[:1].isupper() or (head + tail).strip(",.;:").lower() in KEEP_HYPHEN:
                out = out + line
                joins.append(f'KEEP  {head}{tail}')
            elif out.endswith('k-') and line.startswith('k'):
                out = out[:-2] + 'ck' + line[1:]
                joins.append(f'CK    {head}{tail}')
            else:
                out = out[:-1] + line
                joins.append(f'JOIN  {head}{tail}')
        else:
            out = out + ' ' + line
    return re.sub(r' {2,}', ' ', out)


def main():
    pages = json.loads((SRC / 'pages.json').read_text(encoding='utf-8'))
    sections, joins = [], []
    sec = None
    para = []
    stanza = []

    def flush():
        nonlocal para, stanza
        if para:
            sec['blocks'].append({'type': 'p', 'text': join_lines(para, joins), 'page': para_page[0]})
            para = []
        if stanza:
            sec['blocks'].append({'type': 'verse', 'lines': stanza})
            stanza = []

    para_page = [None]
    for pg, text in pages.items():
        for raw in text.splitlines():
            line = raw.strip()
            if line in ('[CONT]', '[CONT?]'):
                continue
            if line in ('[PARA]', ''):
                flush()
                continue
            if line == '[RULE]':
                flush()
                sec = {'blocks': [], 'page': pg}
                sections.append(sec)
                continue
            m = re.match(r'\[(HEADING|DATELINE|SALUTATION|CLOSING|VERSE)\] (.*)', line)
            if m:
                kind, body = m.group(1).lower(), m.group(2)
                if kind == 'verse':
                    if para:
                        flush()
                    stanza.append(body)
                    continue
                flush()
                if kind == 'closing' and sec['blocks'] and sec['blocks'][-1]['type'] == 'closing':
                    sec['blocks'][-1]['lines'].append(body)
                elif kind == 'closing':
                    sec['blocks'].append({'type': 'closing', 'lines': [body]})
                else:
                    sec['blocks'].append({'type': kind, 'text': body})
                continue
            if line.startswith('Druck des '):
                break  # printer's colophon on the last page
            if line.startswith('['):
                raise SystemExit(f'unknown marker on p{pg}: {line}')
            if not para:
                para_page[0] = pg
            para.append(line)
    flush()

    # Apply emendations to the reading text.
    applied = []
    for old, new, why in EMENDATIONS:
        hits = [b for s in sections for b in s['blocks'] if 'text' in b and old in b['text']]
        if len(hits) != 1:
            raise SystemExit(f'emendation {old!r} matched {len(hits)} blocks')
        hits[0]['text'] = hits[0]['text'].replace(old, new)
        applied.append({'printed': old, 'reading': new, 'note': why})

    out = {'edition': 'Insel-Verlag, Leipzig, 1929 (Insel-Bücherei 406)', 'emendations': applied, 'sections': sections}
    (SRC / 'structured.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')

    txt = []
    for i, s in enumerate(sections):
        txt.append(f'=== section {i} (scan p{s["page"]})')
        for b in s['blocks']:
            if 'text' in b:
                txt.append(f'[{b["type"]}] {b["text"]}')
            else:
                txt.append(f'[{b["type"]}]\n  ' + '\n  '.join(b['lines']))
        txt.append('')
    (SRC / 'text.txt').write_text('\n'.join(txt), encoding='utf-8')
    print(f'{len(sections)} sections')
    print('\n'.join(joins))


if __name__ == '__main__':
    main()
