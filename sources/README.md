# Sources: Rilke, *Briefe an einen jungen Dichter*

Hesse's *Siddhartha* has its own notes in [`fischer-1922/README.md`](fischer-1922/README.md).

## Primary: scan of the Insel-Verlag edition

- **Edition:** Rainer Maria Rilke, *Briefe an einen jungen Dichter*, Insel-Verlag, Leipzig (Insel-Bücherei
  Nr. 406). First published 1929. The colophon of the scanned copy reads "Druck des 101.–120. Tausends von
  der Spamerschen Buchdruckerei in Leipzig", so it is a later printing of the 1929 edition, same text.
- **Scan:** https://monoskop.org/images/5/57/Rilke_Rainer_Maria_Briefe_an_einen_jungen_Dichter.pdf
  (linked from https://monoskop.org/log/?p=11609). 56 pages, 13,879,502 bytes,
  SHA-256 `2acb9826e19d3060980cdec8f446c8fc14bbbc18f4f4fe33e61f672856235640`. Fetched 2026-12-05.
  The PDF is not committed (size); the page images were extracted with `pdfimages -j`.
- **Why this one:** German Wikisource and Projekt Gutenberg-DE don't carry the book (Kappus's introduction
  is still protected in the EU), Zeno doesn't have it, and both archive.org scans are restricted. The scan is
  roman type (Antiqua), clean and complete.

### How the text was made

1. Two independent transcriptions of every page (`insel-1929/raw/transcripts-AB.json`), keeping printed
   lines and line-end hyphens. They disagreed in 13 places, almost all paragraph markers. The three
   wording differences were checked against the page image.
2. `pages.json` is the agreed page transcription. `tools/assemble_source.py` joins hyphenated line breaks
   (keeping real compound hyphens such as *Nicht-Offizier*, *ästhetisch-kritische*), builds paragraphs and
   sections, and writes `insel-1929/structured.json` and `insel-1929/text.txt`.
3. **Cross-check against a second source:** all ten letters were word-diffed against the transcription at
   rilke.de (local copies in `rilke-de/`, not published; diff in `insel-1929/raw/diff-vs-rilke-de.txt`). 151 real differences
   were each checked against the page images by two more independent readers
   (`insel-1929/raw/adjudication.json`). In every case the print matched our transcription. rilke.de
   modernizes some spellings (*erste Mal* for *erstemal*, *Entwicklung* for *Entwickelung*, *verloren gehen*
   for *verlorengehen*) and has its own typos (*unbegereifliche*, *Fragen Sie ich*, *dahinein zu geraden*).
   It also has a salutation in Letter VIII that the 1929 print doesn't.
4. Kappus's introduction has no second source online that we could use, so it was proofread word by word
   against the scan by two more independent readers. Neither found a difference.

### Conventions

- Original spelling and punctuation are kept (daß, muß, erstemal, Entwickelung, ohne weiters).
- Small caps and spaced-out emphasis are written in normal case. Quotes are „…“ as printed.
  Prose dashes are written "–", the sonnet's longer dashes "—".
- Roman numerals for the letters are ours; the 1929 edition separates letters with a rule only.
- In this edition Kappus's sonnet is printed after Letter VII's signature, headed "Sonett" and signed
  "(Franz Kappus)". We keep it there, as verse lines.

### Emendations (printer's errors corrected in the reading text)

| Where | Printed | Reading | Why |
|---|---|---|---|
| Letter VIII, scan p. 46 | einen Streiten, auf dem | einen Streifen, auf dem | "a strip of floor they walk up and down on"; *Streiten* (quarrelling) makes no sense |

## Rights

Rilke died in 1926, so his text is public domain in Germany/EU (since 1997). The book was published in
1929, so it entered the US public domain on 1 January 2025, including Kappus's introduction and sonnet.
The English translation in this app is original, made fresh from the German for this project.
