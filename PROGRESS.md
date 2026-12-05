# Progress

**Live:** https://farkasjoseph.github.io/parallel-reader/

To add it to the Home Screen:

- iPhone or iPad, in Safari: open the link, tap Share, then "Add to Home Screen". It opens full screen
  from there, and works offline after the first visit.
- Android, in Chrome: open the link, tap ⋮, then "Add to Home screen".

Please try it on your iPad Pro and iPhone. I tested in WebKit (Safari's engine) at those screen sizes, but
three things only show up on a real device: the status bar colour when opened from the Home Screen,
whether Read aloud finds a German voice, and how tapping sentences and underlined words feels.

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
- [x] Deployed to GitHub Pages (repo: FarkasJoseph/parallel-reader).
- [ ] Your check on a real iPad and iPhone.
- [ ] Next books from your reading list (paste the titles; I'll check each is public domain first).
