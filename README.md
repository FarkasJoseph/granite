# Parallel Reader

A small reading app for German books with English alongside, sentence by sentence. It works offline once
opened and can be added to the Home Screen on iPhone and iPad.

The first book is Rainer Maria Rilke, *Briefe an einen jungen Dichter* (Insel-Verlag, Leipzig, 1929):
Franz Xaver Kappus's introduction and Rilke's ten letters.

- **German:** transcribed from a scan of the 1929 edition and checked against a second source. See
  [`sources/README.md`](sources/README.md).
- **English:** an original translation made for this app from the German, close to the German word order
  so you can map one onto the other. Notes on harder words are written for intermediate learners.

## Rights

Rilke died in 1926 and the book was published in 1929, so the German text is in the public domain in the
US. The English translation and notes in this repository are new work.

## Running it

Plain HTML, CSS and JavaScript, no build step. Serve the folder with any static server, for example:

    node tools/serve.mjs

Then open http://localhost:8642. The service worker only registers on localhost if you add `?sw` to the URL.

## Data and tools

- `data/books/<id>.json`: a book, built by `tools/build_book.py` from `data/build/de` and `data/build/en`.
- `tools/check_translation.py`: checks every sentence has English, glosses match words in the German, and
  so on.
- `tools/qa.mjs`: Playwright screenshots and checks across phone, tablet and desktop sizes.
- `tools/stamp_sw.py`: run before deploying so installed copies pick up changes.
