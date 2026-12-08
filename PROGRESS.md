# Progress

**Live:** https://farkasjoseph.github.io/granite/

The app is called Granite now. The old address (`/parallel-reader/`) stops working once the repo is renamed, so
add the new one to your Home Screen and delete the old icon.

- Android: your place in each book and your saved words carry over, because Chrome stores them per site.
- iPhone and iPad: each Home Screen icon keeps its own storage, so Granite starts fresh. If you saved words in
  the old one, open it first (it still runs from its offline copy), go to Saved words and export them for Anki.
  I haven't checked this on a real device.

To add it to the Home Screen:

- iPhone or iPad, in Safari: open the link, tap Share, then "Add to Home Screen". It opens full screen
  from there, and works offline after the first visit.
- Android, in Chrome: open the link, tap ⋮, then "Add to Home screen".

Screenshots of every size and theme: open `qa/contact-sheet.html` on the laptop. Problems found and fixed:
`qa/ux-log.md`.

## Milestones

- [x] Brief written (CLAUDE.md), project folder created
- [x] German source: transcribed from a scan of the 1929 Insel edition (two independent passes), cross-checked
      against rilke.de, every difference checked on the page image. Details in `sources/README.md`.
- [x] Split into 440 sentences (intro + 10 letters + Kappus's sonnet), join check passes.
- [x] UX research notes in `docs/ux-notes.md`.
- [x] Translation and word notes: 440 sentences, 812 notes. Translated, then reviewed separately for accuracy,
      notes and English, then a consistency pass. A second, independent check followed: fresh accuracy
      readers, a check for wording that echoes published translations (19 sentences reworded), and a check
      of every noun's gender and plural. A separate agent confirmed each finding before anything changed.
- [x] App build: library, contents, reader with three modes, word notes, saved words with Anki export, read
      aloud, offline service worker. Lighthouse: accessibility 100, best practices 100, layout shift 0.
- [x] Device QA: 18 screen sizes in WebKit and Chromium, all themes, text sizes and modes. Checks for
      sideways scrolling, tap target size, accessibility, keeping your place through rotation and resizing,
      reload, keyboard, back button and offline.
- [x] Deployed to GitHub Pages.
- [x] Your check on iPad and Android: looks good.
- [x] English shelf: the 12 Standard Ebooks EPUBs from `public-domain-epubs` (Odyssey, Iliad, Hamlet, Divine
      Comedy, Karamazov, Monte Cristo and the rest), converted by `tools/import_epub.py`. Same reader, contents
      and saved place, no translation or word notes. Footnote numbers open the note in a popover.
- [x] Renamed to Granite (site title, Home Screen name, repo).
- [x] Read aloud with a recorded voice for all of Rilke: the introduction and the ten letters, 70 minutes.
      Qwen3-TTS (an open speech model) recorded it on this laptop's GPU in 684 clips, and Whisper (speech to
      text) transcribed every clip back to compare with the text. 23 clips were recorded again, most because
      Whisper heard an added, dropped or changed word. Three needed a reading hint instead: "was Not tut" and
      "Altahn" so the voice says the right word, and a cut inside "Welt zu werden, Welt zu werden" because the
      voice kept dropping the repeat. Not verified: old short forms like "hab", "unserm" and "aufstehn" may be
      read as the full modern forms, since Whisper writes both the same way. Siddhartha uses your phone's voice.
- [x] Siddhartha (Hesse, 1922). The German is Project Gutenberg's text, compared word by word with a scan of the
      1922 Fischer edition: 32 transcription errors put back to the print and 7 printing errors corrected
      (`sources/fischer-1922/README.md`). 1,848 sentences and 2,679 word notes, translated from the German and then
      checked sentence by sentence by separate reviewers. Public domain in the US since 1998, like every book
      published before 1923. Read aloud uses your phone's voice. Not checked on a real device yet.
- [ ] Next German book: Beyond Good and Evil (Nietzsche, 1886), also public domain in the US.
