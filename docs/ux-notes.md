# UX notes

Short research pass (Dec 2026) to design the reader from. Numbers marked "measured" were checked
against the font files in `fonts/` by rendering a German Rilke passage in Playwright Chromium.

1. **Measure: 60-75 characters, which is only 23-28em in EB Garamond.** Butterick's range is
   45-90 characters per line; long-form reading sits in the middle of it. Measured, EB Garamond
   averages 0.38em per character (65 chars ≈ 25em) and Source Serif 4 averages 0.45em (65 chars
   ≈ 29em), so a 30-34em column would be ~85 characters in Garamond. Set the column `max-width` in
   `em` so it tracks the font-size setting.
   Source: https://practicaltypography.com/line-length.html

2. **Body size and leading: bigger and looser than it looks on paper.** Butterick puts web body
   text at 15-25px and line spacing at 120-145%. Apple's iOS/iPadOS body text defaults to 17pt
   (11pt floor) and the HIG asks for looser leading on "long passages". EB Garamond's x-height is
   0.41em against Arial's 0.52em (measured), so it needs about 21px to look as big as a 17pt sans.
   Readwise Reader ships 20px / 1.4. Use 1.45 for German (top of Butterick's range; capital umlauts
   need headroom), 1.4 for the smaller English.
   Sources: https://practicaltypography.com/point-size.html, https://practicaltypography.com/line-spacing.html,
   https://developer.apple.com/design/human-interface-guidelines/typography,
   https://docs.readwise.io/reader/docs/faqs/appearance

3. **Paragraphs: space between, ragged right, hyphenated.** Butterick: use a first-line indent or
   space between paragraphs, never both. Reveal mode drops English blocks mid-paragraph, so an
   indent would stop marking where paragraphs start; use about 0.8em of space instead. Keep text
   left-aligned with `hyphens: auto` (plus `-webkit-hyphens`) and `lang="de"`/`lang="en"` on the
   text, since the hyphenation dictionary is picked by language. `text-wrap: pretty` (Safari 26+,
   Sept 2025) evens the rag across the whole paragraph; never use `balance` on body text.
   Sources: https://practicaltypography.com/first-line-indents.html,
   https://webkit.org/blog/16547/better-typography-with-text-wrap-pretty/,
   https://caniuse.com/css-hyphens

4. **Keep English out of sight until asked for.** LingQ users asked for a way to hide meanings that
   show automatically in sentence mode: "my brain doesn't need to work and I won't learn anything."
   Beelinguapp's main control is one tap between dual-language and German-only. Kindle Word Wise
   lets readers thin hints to the hardest words or hide them. So: Reveal is the default, modes
   switch in one tap, gloss meanings appear only on tap, and gloss underlines can be turned off.
   Sources: https://forum.lingq.com/t/hide-automatic-translations-in-sentence-reader-mode/39117,
   https://www.fluentu.com/blog/reviews/beelingapp,
   https://blog.the-ebook-reader.com/2014/11/16/kindle-word-wise-review-and-free-ebook-samples/

5. **Lay out by available width, not by device.** HIG: "Determine layout based on size classes,
   not device type or orientation." iPad windows can be any width under Split View and Stage
   Manager, and the HIG says to "reduce the number of columns when the font size increases." So
   decide columns from characters per column, recomputed on resize and font change:
   `chars = columnWidthPx / (fontSizePx * 0.38)` for EB Garamond. No user-agent checks.
   Sources: https://developer.apple.com/design/human-interface-guidelines/layout,
   https://developer.apple.com/design/human-interface-guidelines/typography

6. **Side-by-side: align by paragraph, link the sentences.** Beelinguapp's split view highlights
   the same passage in both languages during audio. Making every sentence its own grid row would
   chop the prose into one-sentence lines, so make each paragraph a grid row (DE and EN start
   level) and highlight the matching sentence in the other column on tap or hover. Each column
   needs at least 45 characters (17em in Garamond), Butterick's lower bound.
   Source: https://en.wikipedia.org/wiki/Beelinguapp

7. **Popover on wide windows, sheet on narrow ones.** HIG: "Avoid displaying popovers in compact
   views" and use a sheet there. In wide views, point the arrow straight at the word, don't cover
   the word or its line, show one at a time, close on tap outside, and let one tap on another gloss
   word swap popovers directly.
   Source: https://developer.apple.com/design/human-interface-guidelines/popovers

8. **Bottom sheets: short, closable, never covering the word.** NN/g: give it a visible Close
   button (a grab handle alone gets missed and fights system swipes), let Back dismiss it, never
   stack sheets, keep it for short interactions, and don't hide content the user still needs. For
   us: cap it at about 45% of the viewport and scroll the tapped sentence to stay visible above it.
   Source: https://www.nngroup.com/articles/bottom-sheet/

9. **Targets 44pt; inline words a full line tall; hover only for real pointers.** HIG: 44x44pt
   default control size, 28x28pt minimum, about 12pt padding around bezeled controls and 24pt
   around unbezeled ones. Toolbar buttons get 44x44 CSS px. Inline gloss words can't reach 44px
   without overlapping lines, so their hit area fills the line box (21px x 1.45 ≈ 30px, above the
   28pt floor). For small elements the HIG prefers a hover tint over scale or shadow; put hover
   styles behind `@media (hover: hover) and (pointer: fine)`.
   Sources: https://developer.apple.com/design/human-interface-guidelines/accessibility,
   https://developer.apple.com/design/human-interface-guidelines/pointing-devices

10. **Keyboard: a few custom shortcuts, no stolen standard ones.** HIG: don't repurpose standard
    shortcuts (Cmd-F find, Cmd-, settings), Esc cancels, arrow keys move by the app's smallest unit
    (a sentence here), and only frequent actions get custom keys. Space already scrolls a screen in
    every browser, so make Enter the reveal key and only let Space reveal while a sentence has
    focus.
    Source: https://developer.apple.com/design/human-interface-guidelines/keyboards

11. **Themes follow the system; every text colour clears 4.5:1, muted English included.** Readwise
    and Apple Books both offer Light/Dark/Auto, with Auto following the OS. Material's dark-theme
    guidance uses dark grey (#121212) instead of black and off-white text at about 87%, because
    pure white on black blurs. The HIG uses WCAG AA (4.5:1 for text up to 17pt) and says to check
    light and dark separately. Interleaved mode's muted English is where this usually fails.
    Sources: https://docs.readwise.io/reader/docs/faqs/appearance,
    https://support.apple.com/guide/books/ibks8923126d,
    https://m2.material.io/design/color/dark-theme

12. **Motion and screen edges.** Under Reduce Motion the HIG says to "replace x-, y-, and z-axis
    transitions with fades", so the English slide-in becomes a 150ms fade under
    `prefers-reduced-motion`. Respect safe areas (`viewport-fit=cover`, `env(safe-area-inset-*)`)
    and let the top bar hide on scroll down and return on scroll up, as Safari's toolbar does.
    Sources: https://developer.apple.com/design/human-interface-guidelines/accessibility,
    https://developer.apple.com/design/human-interface-guidelines/layout

## What this means for our layout

- **Phone (under 600px wide):** one column, EB Garamond 21px / 1.45, 20px side padding plus
  safe-area insets. That gives about 44 characters per line on a 390px iPhone, the low end of
  Butterick's range and the reason not to raise the default size further. Reveal by default,
  glosses in a bottom sheet, top bar hides on scroll.
- **iPad portrait (1032px):** one centred column at 23px with `max-width: 26em` (about 600px,
  68 characters), leaving ~215px margins. Glosses in popovers. Side-by-side is allowed: two
  ~440px columns come to about 50 characters each at 23px.
- **iPad landscape and desktop (1376px+):** single-column modes get a contents sidebar (~300px)
  beside the same 26em column. Side-by-side hides the sidebar and uses two columns capped at 24em
  (about 63 characters each) with a 3em gutter.
- **Fallback:** when a side-by-side column would drop under 45 characters (Split View, a narrow
  Stage Manager window, a big font size), switch to Interleaved and show that in the mode control;
  switch back when the room returns.
- **Popover vs sheet:** popover at 600px wide and up (full-screen iPad, desktop, wide Split View),
  bottom sheet below that.
- **Type sizes:** default 21px phone, 23px iPad, 21px desktop; a 7-step size control from about
  17px to 30px. English in Interleaved mode at 0.88em, line height 1.4.
- **Themes:** Auto (default) picks Light or Dark from `prefers-color-scheme`; Sepia by choice.
  Starting colours, contrast measured: Light #1d1b18 on #fbfaf7 (16.5:1, muted #5c5750 6.9:1);
  Sepia #3b2f22 on #f4ecd8 (11.0:1, muted #6b5a45 5.6:1); Dark #e8e4dc on #121212 (14.8:1, muted
  #a8a29a 7.4:1). One `theme-color` meta per scheme.
