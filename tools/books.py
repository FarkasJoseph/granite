"""Settings for each German book, shared by split_sentences.py, check_translation.py and build_book.py.

Those tools take a book id as their first argument (default rilke-briefe). Paths for a book:
  <source>                   structured source text (from assemble_source.py or assemble_siddhartha.py)
  <build>/<id>.de.json       German sentences with ids (split_sentences.py)
  <build>/en/<section>.json  English and glosses (the translation pass)
  data/books/<id>.json       what the app loads (build_book.py)
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

BOOKS = {
    'rilke-briefe': {
        'source': 'sources/insel-1929/structured.json',
        'build': 'data/build',
        'meta': {
            'title': 'Briefe an einen jungen Dichter',
            'titleEn': 'Letters to a Young Poet',
            'author': 'Rainer Maria Rilke',
            'years': '1903–1908',
            'about': 'German text from the Insel-Verlag edition, Leipzig 1929, with its original spelling. '
                     'The English translation and word notes were made for this app.',
            'source': {
                'edition': 'Insel-Verlag, Leipzig, 1929 (Insel-Bücherei 406), printing of the 101st–120th thousand',
                'label': 'Scan of the 1929 edition',
                'url': 'https://monoskop.org/images/5/57/Rilke_Rainer_Maria_Briefe_an_einen_jungen_Dichter.pdf',
                'fetched': '2026-12-05',
                'crossCheck': 'https://www.rilke.de/briefe/',
            },
        },
        'library': {'authorShort': 'Rilke', 'year': 1929, 'blurb': 'Kappus’s introduction and ten letters'},
        # Tokens ending in a period that don't end a sentence.
        'abbrev': {'z.', 'Z.', 'd.', 'h.', 'v.', 'B.', 'usw.', 'etc.', 'Prof.', 'Dr.', 'St.'},
        'sections': [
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
        ],
    },
    'siddhartha': {
        'source': 'sources/fischer-1922/structured.json',
        'build': 'data/build/siddhartha',
        'meta': {
            'title': 'Siddhartha',
            'titleEn': 'Siddhartha: An Indian Poem',
            'author': 'Hermann Hesse',
            'years': '1922',
            'about': 'German text of the first edition, S. Fischer, Berlin 1922, with its original spelling: '
                     'Project Gutenberg’s transcription, checked word by word against a scan of that edition. '
                     'The English translation and word notes were made for this app.',
            'source': {
                'edition': 'S. Fischer Verlag, Berlin, 1922 (first to sixth printing)',
                'label': 'Scan of the 1922 edition',
                'url': 'https://archive.org/details/bub_gb_x-7OAAAAMAAJ',
                'transcription': 'https://www.gutenberg.org/ebooks/2499',
                'fetched': '2026-12-07',
            },
        },
        'library': {'authorShort': 'Hesse', 'year': 1922, 'blurb': 'Twelve chapters in two parts'},
        'abbrev': set(),
        'sections': [
            dict(id='c1', numeral='', title='Der Sohn des Brahmanen', titleEn='The Son of the Brahmin',
                 part='Erster Teil', partEn='Part One'),
            dict(id='c2', numeral='', title='Bei den Samanas', titleEn='With the Samanas', part='Erster Teil', partEn='Part One'),
            dict(id='c3', numeral='', title='Gotama', titleEn='Gotama', part='Erster Teil', partEn='Part One'),
            dict(id='c4', numeral='', title='Erwachen', titleEn='Awakening', part='Erster Teil', partEn='Part One'),
            dict(id='c5', numeral='', title='Kamala', titleEn='Kamala', part='Zweiter Teil', partEn='Part Two'),
            dict(id='c6', numeral='', title='Bei den Kindermenschen', titleEn='With the Child People',
                 part='Zweiter Teil', partEn='Part Two'),
            dict(id='c7', numeral='', title='Sansara', titleEn='Sansara', part='Zweiter Teil', partEn='Part Two'),
            dict(id='c8', numeral='', title='Am Flusse', titleEn='By the River', part='Zweiter Teil', partEn='Part Two'),
            dict(id='c9', numeral='', title='Der Fährmann', titleEn='The Ferryman', part='Zweiter Teil', partEn='Part Two'),
            dict(id='c10', numeral='', title='Der Sohn', titleEn='The Son', part='Zweiter Teil', partEn='Part Two'),
            dict(id='c11', numeral='', title='Om', titleEn='Om', part='Zweiter Teil', partEn='Part Two'),
            dict(id='c12', numeral='', title='Govinda', titleEn='Govinda', part='Zweiter Teil', partEn='Part Two'),
        ],
    },
}


def from_argv():
    """Take a book id off the front of sys.argv if there is one. Returns (id, settings, build dir)."""
    book_id = sys.argv.pop(1) if len(sys.argv) > 1 and sys.argv[1] in BOOKS else 'rilke-briefe'
    cfg = BOOKS[book_id]
    return book_id, cfg, ROOT / cfg['build']
