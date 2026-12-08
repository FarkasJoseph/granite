# Granite

A small reading app for German books with English alongside, sentence by sentence, plus a shelf of classics
in English. It works offline once opened and can be added to the Home Screen on iPhone and iPad.

The first book is Rainer Maria Rilke, *Briefe an einen jungen Dichter* (Insel-Verlag, Leipzig, 1929):
Franz Xaver Kappus's introduction and Rilke's ten letters.

- **German:** transcribed from a scan of the 1929 edition and checked against a second source. See
  [`sources/README.md`](sources/README.md).
- **English:** an original translation made for this app from the German, close to the German word order
  so you can map one onto the other. Notes on harder words are written for intermediate learners.

The English shelf has twelve books from [Standard Ebooks](https://standardebooks.org), converted from their
EPUBs by `tools/import_epub.py`: Homer, Marcus Aurelius, Plato, Seneca, Shakespeare, Dumas, Aristotle,
Dostoevsky, Dante and Cervantes, in public domain translations.

## Rights

Rilke died in 1926 and the book was published in 1929, so the German text is in the public domain in the
US. The English translation and notes in this repository are new work. The Standard Ebooks texts and covers
are public domain in the US, and Standard Ebooks dedicates its own work on them to the public domain (CC0).

## Running it

Plain HTML, CSS and JavaScript, no build step. Serve the folder with any static server, for example:

    node tools/serve.mjs

Then open http://localhost:8642. The service worker only registers on localhost if you add `?sw` to the URL.

## Data and tools

- `data/books/<id>.json`: a book, built by `tools/build_book.py` from `data/build/de` and `data/build/en`.
- `tools/check_translation.py`: checks every sentence has English, glosses match words in the German, and
  so on.
- `tools/qa.mjs`: Playwright screenshots and checks across phone, tablet and desktop sizes.
- `tools/import_epub.py`: turns Standard Ebooks EPUBs into English-only books, one section per chapter, with
  their endnotes.
- `tools/tts_render.py`: records the German with Qwen3-TTS (an open voice model, Apache-2.0) for Read aloud.
  It needs a separate Python 3.12 env with CUDA PyTorch, `qwen-tts` and `faster-whisper`, and a GPU. Whisper
  transcribes every clip back and any clip that doesn't match the text is recorded again. All of Rilke is
  recorded. To redo part of it: delete those clips, `SECTIONS=l2,l3 python tools/tts_render.py render 2`, then
  `check` and `assemble` the same way, then `python tools/build_book.py`. Read the clips Whisper scores above
  zero: one added word only costs a few percent, under the automatic limit. The voice sometimes keeps talking
  past a clip that ends on a comma, or drops a phrase said twice in a row; `SPOKEN` in the script can move the
  cut or respell a word.
- `tools/stamp_sw.py`: run before deploying so installed copies pick up changes.
