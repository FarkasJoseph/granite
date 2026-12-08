# Source: Hesse, *Siddhartha* (1922)

## Text

- **Edition:** Hermann Hesse, *Siddhartha. Eine indische Dichtung*, S. Fischer Verlag, Berlin, 1922, the
  first edition.
- **Transcription:** Project Gutenberg eBook #2499, https://www.gutenberg.org/ebooks/2499, made by "scanning
  the original 1922 edition" (Michael Pullen, Stefan Langer, Mary Cicora). The plain text
  https://www.gutenberg.org/cache/epub/2499/pg2499.txt was fetched 2026-12-07 and is kept unchanged as
  `raw/pg2499.txt` (as downloaded: 240,238 bytes, CRLF line ends, SHA-256
  `4abd9cdc1e98e880229eab7a4b565e8867b0438b007117780078626e8a200102`; git stores it with LF).
- **Why this one:** German Wikisource and Zeno don't have the book, and Projekt Gutenberg-DE only lists the
  title in Hesse's bibliography. Hesse died in 1962, so the text is still protected in Germany.
- `tools/assemble_siddhartha.py` turns it into `structured.json` and `text.txt`.

## Cross-check against a scan of the 1922 edition

- **Scan:** Internet Archive `bub_gb_x-7OAAAAMAAJ` (a Google scan), https://archive.org/details/bub_gb_x-7OAAAAMAAJ.
  Title page: "1922 · S. Fischer/Verlag/Berlin", back of it: "Erste bis sechste Auflage … Copyright 1922 by
  S. Fischer, Verlag, Berlin". The PDF (8,018,467 bytes, SHA-256
  `89ea7e8f3dd1edcceeabcae289f1ed365277127a868995a08a512de386b886f4`, fetched 2026-12-07) is not committed;
  its OCR text is `raw/scan-ocr.txt`.
- **Method:** the whole book, not just one chapter, was word-diffed against the OCR chapter by chapter, then
  diffed again with the punctuation `. , ; : ? !` included. OCR noise (misread letters, running heads, words
  split by letter-spacing) was filtered by checking whether the OCR word occurs in the text at all. Every
  difference left over (57 words and 16 punctuation marks), and a dozen noisy spots that could hide a real
  difference, was looked up on the page image.
- **Result:** Gutenberg differs from the print in 32 places. They are listed in `CORRECTIONS` in
  `tools/assemble_siddhartha.py` and corrected to the print, for example *Jungeren* → *jüngeren*,
  *Erdbodene* → *Erdboden*, *alt zu worden* → *alt zu werden*, *der All-Eine* → *der Alleine*,
  *kennengelernt* → *kennen gelernt*, *unser Torheit* → *unsre Torheit*, *sagen;* → *sagen:*. A few, such as
  *All-Eine*, look like readings from a later edition rather than typos. Three of the 32, all commas
  (*gezogen sich*, *schon, lange*, *besitzlos?“,*), got past the diff and were caught during translation.
- **Not compared word by word:** quote and dash characters. Gutenberg has straight quotes and `--`; the
  print's „…“, ‚…‘ and dashes are restored by the script. Where the print puts a comma inside or outside a
  closing quote, Gutenberg follows it (spot-checked).

## Conventions

- Original spelling kept: *daß*, *Fluß*, *dem Flusse*, *Entwickelung*, and both *Nirwana* and *Nirvana*
  as printed.
- Quotes „…“ and ‚…‘ as printed, apostrophe ’ (*Vishnu’s*). The print's spaced dashes are written " – ",
  as in the Rilke source.
- The part headings (*Erster Teil*, *Zweiter Teil*) are kept as chapter metadata. The two dedications are
  the first sentence of chapters 1 and 5.

## Emendations (printer's errors corrected in the reading text)

Gutenberg already has the corrected reading, except for *Siddharta* and *zuzammen*, which it keeps.

| Where | Printed | Reading | Why |
|---|---|---|---|
| Der Sohn des Brahmanen, PDF p. 11 | zu nähren, Er hatte | zu nähren. Er hatte | comma before a new sentence |
| Sansara, PDF p. 78 | Er merkte nur, das jene | Er merkte nur, daß jene | *das* for *daß* |
| Am Flusse, PDF p. 97 | Ich lobe dich, Siddharta, | Ich lobe dich, Siddhartha, | the name's only misspelling in the book |
| Am Flusse, PDF p. 99 | die Lehre, die Sinnlosigkeit | die Leere, die Sinnlosigkeit | a list of states (Ekel, Leere, Sinnlosigkeit); *Lehre* (teaching) doesn't fit |
| Der Fährmann, PDF p. 102 | Siddhartha saß und und sah | Siddhartha saß und sah | *und* printed twice across a line break |
| Der Sohn, PDF p. 122 | mit Grasseilen zu-zammen | mit Grasseilen zusammen | *zusammen* misspelled across a line break |
| Govinda, PDF p. 134 | entfernt vom Flusse wohne | entfernt vom Hain am Flusse wohne | a ferryman who lives a day away from the river; the grove was just mentioned |

The last one is the least certain: the print's reading is odd but not impossible.

One printer's error is left as printed. In Sansara (PDF p. 83), the sentence *In den Knabenjahren hatte er es
gekostet, …* repeats part of a line from the next sentence (*hatte er es in seinem Herzen gefühlt: „Ein Weg
liegt vor*) in place of a line that is lost. Rebuilding the lost words would be a guess, so the German keeps
the print (plus Gutenberg's closing quote). A gloss on that sentence points out the error, and the English
gives the evident sense.

## Rights

*Siddhartha* was published in 1922. Works published in the US or abroad before 1923 are in the US public
domain; 1922 works entered it on 1 January 1998. Gutenberg's transcription adds nothing copyrightable. In
Germany and the EU the text is protected until the end of 2032, which doesn't matter for this app, hosted
in the US. The English translation and notes are original work made from the German for this project,
without reference to Hilda Rosner's translation (1951) or any other.
