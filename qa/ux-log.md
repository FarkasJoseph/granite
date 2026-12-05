# UX log

Issues found by looking at the Playwright screenshots (`node tools/qa.mjs`) and the automated checks, and what was done about each.

## Round 1 (iPhone 390x844, iPad Pro 13" portrait and landscape)

| Where | Issue | Fix |
| --- | --- | --- |
| Library, Saved | A red rounded line across the page under the content. It was the focus ring on `<main>`, which the app focuses after each route change so screen readers announce the new page. | Hide the outline on `#main:focus`. Keyboard focus rings elsewhere are unchanged. |
| Every screen | Grey smudge in the top-left corner: the shadow of the hidden "skip to text" link leaking in from above the screen. | Park the link further up (`top: -120px`). |
| Library | Cover text and the "Open" link were underlined like plain links, and the arrow icon never showed (SVG had no size). | No underline on the cover; "Open" is now an outlined pill with a sized chevron. |
| Library | Small "RILKE" on the cover failed contrast (4.23:1, needs 4.5:1). | Darker cover red (#a3372a, same as the icon) and no opacity on the text. |
| Contents | The introduction row showed a lone red dot where the letters have numerals. It read as a stray character. | Leave the numeral cell empty for the introduction. |
| Reader | Text showed through the top bar (94% opaque plus blur). Distracting behind the bar title, especially in dark mode. | Solid bar background, no backdrop blur. |
| Letter VII sonnet | Each stanza was centred on its own widest line, so the four stanzas started at different left edges, and the long third stanza ran full width and wrapped like prose. | Stanzas share one fixed indent; wrapped verse lines get a hanging indent. In side-by-side mode the indent goes on the cells so the DE and EN columns stay aligned with the prose rows. |
| Letter VII sonnet | "Öfter" looked malformed in a downscaled screenshot. | Checked at full resolution: renders correctly. No change. |
| Test script | Settings button unreachable mid-letter because the bar tucks away on scroll-down. That is intended; the test now scrolls up a little first, as a person would. | Test only. |

## Round 2 (desktop 1440x900, iPhone re-check)

| Where | Issue | Fix |
| --- | --- | --- |
| Reader, top of each letter | The heading inherited the browser's default `h1` size, so the numeral was 88px tall with a 67px gap under it. On a phone the first 260px of a letter had no text. | Heading sized from the body text: numeral at 3em, tighter margins. Text now starts about 80px higher. |
| Desktop gloss popover | Checked near the right edge of the column: it opens below the word with the arrow on the word and stays on screen. | No change. |
| Side by side (sepia, desktop) | Checked: German and English rows line up sentence by sentence; both columns hyphenate in their own language. | No change. |
| Lighthouse (Letter I) | Mobile performance 89: Lighthouse throttles to slow 4G and the local test server sends the 274 KB book uncompressed, so the first paint of text waits on it. Accessibility 100, best practices 100, layout shift 0.001. | None needed. GitHub Pages gzips JSON, and after the first visit everything comes from the service worker cache. |

## Round 3 (final text, demo recording)

| Where | Issue | Fix |
| --- | --- | --- |
| Reader top bar | Found while scripting the demo: the bar tucks away on scroll-down and should come back on scroll-up, but the handler only looked at the distance moved since the previous frame (more than 6px). A slow, gentle scroll moves less than that per frame, so once tucked the bar never came back unless you flicked. | Measure the distance since the scroll last changed direction: 24px up shows the bar, 24px down hides it. Probe: slow 5px steps now tuck after 45px down and untuck after 40px up; a 15px wobble does nothing. |
| Letter I, gloss on "meiner … gedenkt" | Found by the independent translation check: the app underlines the first whole-word match, and "meiner" occurs twice in that sentence ("dieser meiner Empfindung" … "daß er meiner noch gedenkt"), so the wrong word was underlined with a note that didn't fit it. | Gloss text is now "meiner noch gedenkt", which can only match the intended words. Scanned all 812 glosses for the same pattern: 15 more have a repeated word, and in all of them the app already picks the intended one (or both occurrences mean the same). |
| Gloss cards for nouns | "das das Endliche", "das Halbzerschlagenes": the card adds the article itself, so lemmas must not include it and adjectival nouns need the weak form. | Lemmas corrected (Endliche, Halbzerschlagene). |
| iPhone landscape (844x390): settings and gloss cards | At 844 wide the settings panel and gloss notes open as anchored cards, but the screen is only 390 tall. Settings (448px) ran off the bottom, hiding the theme picker; a gloss card near the bottom covered its own "Save word" button. | Cards now go on whichever side of the word has room; if neither side fits, they take the roomier side, cap their height and scroll inside. Re-checked: both stay on screen. |
