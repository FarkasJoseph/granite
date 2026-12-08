"""Turn Standard Ebooks EPUBs into plain (English-only) books for the app.

    python tools/import_epub.py "<folder with the .epub files>"

Each EPUB becomes data/books/<id>.json with one section per reading unit (chapter, letter, canto...), its
endnotes, and a small cover in data/covers/. The entries are added to data/library.json after the German books.
"""
import html
import json
import pathlib
import posixpath
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
X = '{http://www.w3.org/1999/xhtml}'
EPUB_TYPE = '{http://www.idpf.org/2007/ops}type'
XML_LANG = '{http://www.w3.org/XML/1998/namespace}lang'

# file name (from the number on the file) -> app id, short author for the cover, translator line
BOOKS = {
    '01': ('odyssey', 'Homer'), '02': ('meditations', 'Marcus Aurelius'), '05': ('trial-of-socrates', 'Plato'),
    '08': ('seneca-letters', 'Seneca'), '11': ('iliad', 'Homer'), '12': ('hamlet', 'Shakespeare'),
    '13': ('monte-cristo', 'Dumas'), '14': ('nicomachean-ethics', 'Aristotle'),
    '16': ('brothers-karamazov', 'Dostoevsky'), '17': ('republic', 'Plato'), '18': ('divine-comedy', 'Dante'),
    '22': ('don-quixote', 'Cervantes'),
}
SKIP_FILES = re.compile(r'(titlepage|imprint|colophon|uncopyright|halftitlepage|endnotes(-\d+)?|loi)\.xhtml$')
# Merge small sub-units (a book of Aristotle's short chapters) into their parent when they share its file.
MERGE_MAX, MERGE_MEAN = 60_000, 4_000
MERGE_FOR = {'14': (100_000, 16_000)}  # Aristotle: read each part of a book, not its one-page chapters
# epub:type values the stylesheet uses, mapped to class names.
TYPES = {
    'z3998:poem': 't-poem', 'z3998:verse': 't-verse', 'z3998:song': 't-song', 'z3998:hymn': 't-song',
    'z3998:persona': 't-persona', 'z3998:stage-direction': 't-stage', 'z3998:letter': 't-letter',
    'z3998:salutation': 't-salutation', 'z3998:valediction': 't-valediction', 'z3998:signature': 't-signature',
    'z3998:sender': 't-signature', 'z3998:postscript': 't-postscript', 'se:letter.dateline': 't-dateline',
    'se:bridgehead': 't-bridgehead', 'epigraph': 't-epigraph', 'dedication': 't-dedication',
    'z3998:dramatis-personae': 't-personae', 'title': 't-title', 'subtitle': 't-subtitle', 'se:label': 't-label',
    'z3998:drama': 't-drama', 'z3998:inscription': 't-inscription', 'z3998:footnote': 't-fn',
}
KEEP_CLASS = re.compile(r'^i\d$')
INLINE = {'span', 'i', 'em', 'b', 'strong', 'cite', 'q', 'sup', 'sub', 'small', 'abbr', 'time', 'var', 'a', 'br', 'img'}
BLOCK_RENAME = {'section': 'div', 'article': 'div', 'header': 'div', 'footer': 'div', 'hgroup': 'div', 'aside': 'div',
                'figure': 'div', 'figcaption': 'p', 'time': 'span', 'var': 'i', 'tbody': None, 'thead': None,
                'tfoot': None}
KEEP = {'div', 'p', 'blockquote', 'ol', 'ul', 'li', 'table', 'tr', 'td', 'th', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'hr', 'dl', 'dt', 'dd', *INLINE}
WS = re.compile(r'\s+')
SHORT_TITLE = re.compile(r'(Chapter|Scene|Canto|Book|Part|Letter) [IVXLC]+|Introduction|Preface|Dedication|Opening')


def local(tag):
    return tag.split('}')[-1]


def text_len(el):
    return len(WS.sub(' ', ''.join(el.itertext())).strip())


class Book:
    def __init__(self, path, num):
        self.zip = zipfile.ZipFile(path)
        self.id, self.short = BOOKS[num]
        self.merge = MERGE_FOR.get(num, (MERGE_MAX, MERGE_MEAN))
        self.trees = {}
        opf_path = next(n for n in self.zip.namelist() if n.endswith('.opf'))
        self.base = posixpath.dirname(opf_path)
        self.opf = ET.fromstring(self.zip.read(opf_path))
        self.unit_of = {}   # (file, fragment or None) -> section id, for links between units
        self.images = {}    # epub path -> served path

    def tree(self, name):
        if name not in self.trees:
            folder = '' if name == 'toc.xhtml' else 'text'
            self.trees[name] = ET.fromstring(self.zip.read(posixpath.join(self.base, folder, name)))
        return self.trees[name]

    def meta(self, key):
        dc = '{http://purl.org/dc/elements/1.1/}'
        for el in self.opf.iter():
            if el.tag == dc + key or (el.tag.endswith('meta') and el.get('property') == key):
                return (el.text or '').strip()
        return ''

    def find(self, name, frag):
        root = self.tree(name)
        if not frag:
            return root.find(X + 'body')
        return next((e for e in root.iter() if e.get('id') == frag), None)

    # --- table of contents -> reading units
    def toc(self):
        nav = next(n for n in self.tree('toc.xhtml').iter(X + 'nav') if n.get(EPUB_TYPE) == 'toc')

        def walk(ol, depth):
            out = []
            for li in ol.findall(X + 'li'):
                a = li.find(X + 'a')
                href = a.get('href').replace('text/', '', 1) if a.get('href').startswith('text/') else a.get('href')
                name, _, frag = href.partition('#')
                sub = li.find(X + 'ol')
                node = {'title': WS.sub(' ', ''.join(a.itertext())).strip(), 'file': name, 'frag': frag or None,
                        'kids': walk(sub, depth + 1) if sub is not None else []}
                el = self.find(name, frag)
                node['el'] = el
                node['size'] = text_len(el) if el is not None else 0
                out.append(node)
            return out
        return walk(nav.find(X + 'ol'), 0)

    def units(self):
        """Pick reading units: leaves, or a parent whose small children all live in its own file."""
        units = []

        def visit(node, path):
            kids = [k for k in node['kids'] if not SKIP_FILES.search(k['file'])]
            same_file = kids and all(k['file'] == node['file'] and k['frag'] for k in kids)
            if kids and same_file and node['size'] <= self.merge[0] and node['size'] / len(kids) < self.merge[1]:
                kids = []  # small children in one file: read them as one unit
            if not kids:
                if node['el'] is not None and not SKIP_FILES.search(node['file']):
                    units.append({**node, 'path': path, 'exclude': []})
                return
            self.opening(node, kids, path + [node['title']], units)
            for k in kids:
                visit(k, path + [node['title']])

        book_title = self.meta('title')
        for top in self.toc():
            if SKIP_FILES.search(top['file']) and not top['kids']:
                continue
            # The node named after the book itself (on the half title page) isn't a heading worth showing.
            if top['title'] == book_title and top['kids']:
                self.opening(top, top['kids'], [], units)
                for k in top['kids']:
                    visit(k, [])
            else:
                visit(top, [])
        return units

    def opening(self, node, kids, path, units):
        """Text in a parent that isn't in any child: Longfellow's sonnets before each cantica, the Republic's cast."""
        if node['el'] is None or SKIP_FILES.search(node['file']):
            return
        inner = [k['frag'] for k in kids if k['file'] == node['file'] and k['frag']]
        if self.leftover(node['el'], inner) < 40:
            return  # only a heading ("Part I")
        inside = {id(x) for e in node['el'].iter() if e.get('id') in inner for x in e.iter()}
        own = [e for e in node['el'].iter() if id(e) not in inside]
        heads = [self.plain_text(e) for e in own if re.fullmatch(r'h[1-6]', local(e.tag))]
        cast = any('z3998:dramatis-personae' in (e.get(EPUB_TYPE) or '') for e in own)
        title = 'Persons of the Dialogue' if cast else next((t for t in heads if t != node['title']), 'Opening')
        units.append({**node, 'title': title, 'path': path, 'exclude': inner})

    @staticmethod
    def plain_text(el):
        """Text of an element without its note numbers."""
        def walk(e):
            if 'noteref' in (e.get(EPUB_TYPE) or ''):
                return e.tail or ''
            return (e.text or '') + ''.join(walk(c) for c in e) + (e.tail or '')
        return WS.sub(' ', (el.text or '') + ''.join(walk(c) for c in el)).strip()

    def leftover(self, el, exclude_ids):
        total = text_len(el)
        for e in el.iter():
            if e.get('id') in exclude_ids:
                total -= text_len(e)
        heads = sum(text_len(e) for e in el.iter() if local(e.tag) in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hgroup')
                    and not any(x.get('id') in exclude_ids for x in e.iter()))
        return total - heads

    # --- HTML out
    def serialize(self, el, src_file, exclude=(), top=0):
        out = []

        def attrs(e, tag):
            a = []
            cls = [TYPES[t] for t in (e.get(EPUB_TYPE) or '').split() if t in TYPES]
            cls += [c for c in (e.get('class') or '').split() if KEEP_CLASS.match(c)]
            if cls:
                a.append(f'class="{" ".join(dict.fromkeys(cls))}"')
            lang = e.get(XML_LANG) or e.get('lang')
            if lang:
                a.append(f'lang="{lang}"')
            if tag in ('td', 'th'):
                for k in ('colspan', 'rowspan'):
                    if e.get(k):
                        a.append(f'{k}="{e.get(k)}"')
            return a

        def text(t):
            return html.escape(t, quote=False) if t else ''

        def walk(e, in_pre=False):
            if e.get('id') in exclude:
                return
            tag = local(e.tag)
            types = (e.get(EPUB_TYPE) or '').split()
            if tag == 'a':
                href = e.get('href') or ''
                if 'noteref' in types:
                    note = href.partition('#')[2]
                    out.append(f'<a class="nref" role="button" tabindex="0" data-n="{note}">{text(e.text)}</a>')
                    out.append(text(e.tail))
                    return
                if 'backlink' in types:
                    out.append(text(e.tail).lstrip())
                    return
                target = self.link(src_file, href)
                out.append((f'<a href="{target}">' if target else '') + text(e.text))
                for c in e:
                    walk(c)
                out.append(('</a>' if target else '') + text(e.tail))
                return
            elif tag == 'img':
                src = self.image(src_file, e.get('src'))
                if src:
                    out.append(f'<img src="{src}" alt="{html.escape(e.get("alt") or "")}" loading="lazy">')
                out.append(text(e.tail))
                return
            elif tag == 'br':
                out.append('<br>' + text(e.tail))
                return
            name = BLOCK_RENAME.get(tag, tag)
            if tag in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6'):
                name = f'h{min(6, max(1, int(tag[1]) - top + 1))}'
            if name is not None and name not in KEEP and name != 'div':
                name = 'span' if tag in INLINE else 'div'
            if tag in ('body',):
                name = 'div'
            if name:
                a = attrs(e, name)
                out.append(f'<{name}{" " + " ".join(a) if a else ""}>')
            out.append(text(e.text))
            for c in e:
                walk(c)
            if name:
                out.append(f'</{name}>')
            out.append(text(e.tail))

        walk(el)
        s = ''.join(out)
        s = WS.sub(' ', s)
        s = re.sub(r'\s*(</?(?:div|p|blockquote|ol|ul|li|table|tr|td|th|h\d|hr|dl|dt|dd)(?: [^>]*)?>)\s*', r'\1', s)
        return s.strip()

    def link(self, src_file, href):
        if href.startswith(('http://', 'https://')):
            return None  # outside links in the text are rare; keep them as text
        name, _, frag = href.partition('#')
        name = posixpath.normpath(posixpath.join(posixpath.dirname(src_file), name)) if name else src_file
        sec = self.unit_of.get((name, frag or None))
        el = self.find(name, frag) if frag and not sec else None
        if el is not None:
            # a link to something inside a unit: find the unit that holds it. Units come in document order, a
            # parent's opening before its children, so the last match is the innermost one.
            for (f, fr), sid in self.unit_of.items():
                owner = self.find(f, fr) if f == name and fr else None
                if owner is not None and any(x is el for x in owner.iter()):
                    sec = sid
        if not sec:
            sec = self.unit_of.get((name, None)) or next((sid for (f, _), sid in self.unit_of.items() if f == name), None)
        return f'#/b/{self.id}/{sec}' if sec else None

    def image(self, src_file, src):
        full = posixpath.normpath(posixpath.join(self.base, 'text', posixpath.dirname(src_file), src))
        try:
            data = self.zip.read(full)
        except KeyError:
            return None
        served = f'data/img/{self.id}/{posixpath.basename(full)}'
        dest = ROOT / served
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        return served

    def notes(self):
        notes = {}
        for name in self.zip.namelist():
            if not re.search(r'text/endnotes(-\d+)?\.xhtml$', name):
                continue
            rel = posixpath.relpath(name, posixpath.join(self.base, 'text'))
            for li in self.tree(rel).iter(X + 'li'):
                if 'endnote' in (li.get(EPUB_TYPE) or '') and li.get('id'):
                    inner = self.serialize(li, rel)
                    notes[li.get('id')] = re.sub(r'^<li[^>]*>|</li>$', '', inner)
        return notes

    def build(self):
        units = self.units()
        for i, u in enumerate(units):
            u['id'] = f's{i + 1}'
            self.unit_of.setdefault((u['file'], u['frag']), u['id'])
        titles = [u['title'] for u in units]
        sections = []
        for u in units:
            levels = [int(local(e.tag)[1]) for e in u['el'].iter() if re.fullmatch(r'h[1-6]', local(e.tag))]
            top = min(levels) if levels else 2
            title = u['title']
            if re.fullmatch(r'[IVXLC]+', title):
                title = f'Chapter {title}'
            label = title
            if u['path'] and (titles.count(u['title']) > 1 or SHORT_TITLE.fullmatch(title)):
                parent = u['path'][-1]
                label = parent if parent == title else f'{parent}, {title}'
            sections.append({'id': u['id'], 'title': title, 'label': label, 'path': u['path'],
                             'html': self.serialize(u['el'], u['file'], set(u['exclude']), top)})
        return sections


def cover(zf, base, book_id):
    data = zf.read(posixpath.join(base, 'images/cover.jpg'))
    out = ROOT / 'data' / 'covers' / f'{book_id}.jpg'
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.jpg', delete=False) as tmp:
        tmp.write(data)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp.name, '-vf', 'scale=400:-1', '-q:v', '5', str(out)],
                   check=True)
    pathlib.Path(tmp.name).unlink()
    return f'data/covers/{book_id}.jpg'


def main():
    folder = pathlib.Path(sys.argv[1])
    lib_path = ROOT / 'data' / 'library.json'
    library = [b for b in json.loads(lib_path.read_text(encoding='utf-8')) if b.get('kind') != 'plain']
    for path in sorted(folder.glob('*.epub')):
        num = path.name[:2]
        if num not in BOOKS:
            print('skip', path.name)
            continue
        bk = Book(path, num)
        sections = bk.build()
        notes = bk.notes()
        title = bk.meta('title')
        author = bk.meta('creator')
        translator = next((el.text.strip() for el in bk.opf.iter() if el.get('id') == 'translator'), '')
        se_url = bk.meta('identifier')
        if not se_url.startswith('http'):
            se_url = bk.meta('source')  # the two Plato books were cut from the Dialogues; their page is the source
        book = {
            'id': bk.id, 'kind': 'plain', 'lang': 'en', 'title': title, 'author': author, 'translator': translator,
            'about': f'Text from the Standard Ebooks edition, proofread against scans of the printed book.',
            'source': {'url': se_url, 'file': path.name},
            'sections': sections, 'notes': notes,
        }
        out = ROOT / 'data' / 'books' / f'{bk.id}.json'
        out.write_text(json.dumps(book, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        library.append({
            'id': bk.id, 'kind': 'plain', 'lang': 'en', 'title': title, 'author': author, 'authorShort': bk.short,
            'blurb': f'Translated by {translator}' if translator else '', 'cover': cover(bk.zip, bk.base, bk.id),
            'list': int(num), 'sections': len(sections), 'sectionLabels': {s['id']: s['label'] for s in sections},
        })
        print(f'{bk.id}: {len(sections)} sections, {len(notes)} notes, {out.stat().st_size // 1024} KB')
    lib_path.write_text(json.dumps(library, ensure_ascii=False, indent=1), encoding='utf-8')


if __name__ == '__main__':
    main()
