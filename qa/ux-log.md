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

## Round 4 (English shelf, Granite)

Six reviewers each took a group of devices and looked at the library, the top of a letter and the four new English-book shots. A second reviewer re-opened each flagged image and tried to argue it away. 36 of 46 findings held up; most were the same problem seen on several devices.

| Where | Issue | Fix |
| --- | --- | --- |
| Library, iPad and desktop | One column of wide, mostly empty cards. The two-column grid could never start: it needed 720px and the page was capped at 704px. | Library page widens to 66rem from 900px, so cards sit two across. Unopened books no longer show an empty progress track and "Not started". |
| Contents, grouped books | "Book I: The History of a Family" was grey italic and smaller than the chapters under it, boxed by the same rules, so it read like a disabled row. | Group headings are full-colour semibold, larger than the chapters, with no rule between a heading and its first chapter. |
| Contents and sidebar | Titles wrapped early ("The Deputy Procureur du / Roi") because every row kept an empty 42px column for a progress figure. | The progress column only takes space when it has something to show. |
| Hamlet | Names inside stage directions fell back to browser bold and were the darkest marks on the page; the scene setting ("A room in Polonius' house.") was upright like dialogue. | Names take the weight of their line; the setting line is italic like the other directions. |
| Chapter headings | "Scene  III", "Canto  I": a double gap, from a margin I added on top of the space already in the text. | Margin removed. |
| Note popovers | On short landscape phones the card had about 215px and cut long notes off mid-quote; on taller screens a long note was cut at the card's edge with nothing to say it scrolls. Quotes inside notes had 40px indents on both sides. | Landscape phones get a bottom sheet. A card that scrolls fades out at the bottom until you reach the end. Quote indent matches the reader. |
| iPhone SE, note sheet | The sheet covered the note number that was tapped. | Opening a sheet scrolls the page just enough to keep the tapped word above it (applies to German word notes too). |
| German and English text | Hyphenation split short words ("er- / reicht", "ta- / ble") and stacked hyphens on consecutive lines. | At least 3 letters on each side of a break, words under 6 letters never split, at most 2 hyphens in a row (Safari). Both engines support this (checked in Playwright WebKit and Chromium). |
| Top bar with sidebar open | Title centred on the whole window, about 150px left of the text column under it. | With the sidebar open the title is centred over the text. |
| Sidebar after scrolling | The top bar tucks away, but the sidebar kept a blank band where the bar had been. | Sidebar moves up with the bar. |
| Library copy | Single words alone on the last line ("words.", "Ebooks."). | Balanced line breaks for short copy. |
| Test script | Two shots caught the previous page: the helper waited for "any page that isn't Loading", which the old page already was. The 1920 prose shot showed the Divine Comedy; the SE one was never scrolled. | The helper marks the old page and waits for a new one. |
| English prose, iPhone | Flagged as a deep ragged right edge. Measured: lines reach the margin, average 29px short at about 33 characters a line. | Normal for ragged-right text at phone width. No change. |

## Round 5 (Siddhartha)

I read Erwachen (chapter 4, all 58 sentences) in the app with the English under each sentence, opened word notes, and looked at the two new Siddhartha shots on a phone, an iPad and the desktop.

| Where | Issue | Fix |
| --- | --- | --- |
| Contents | Every chapter sat behind an empty column kept for Rilke's roman numerals. Chapters with the same name in both languages showed it twice ("Gotama / Gotama", "Sansara / Sansara"). | A book in parts uses the English shelf's grouped layout, with no numeral column. The English title is left out when it matches the German, in the contents, the top bar and the chapter heading. |
| Reading settings | The keyboard hint said "[ and ] change letter" in a book of chapters. | It says "change chapter" for every book, as the English shelf already did. |
| Word notes on adjectival nouns | 51 notes had lemmas like "der Erhabene", or "Heiliger" with the plural "Heilige". The card adds the article itself, so it would show "der der Erhabene" and "der Heiliger, plural die Heilige". | No article in the lemma, and the form that follows "der", with the plural in -en: "der Heilige, plural die Heiligen". Checked on the card for Geistiger in chapter 4. |
| Word notes on repeated words | 80 notes on a word that occurs twice in its sentence. The app underlines the first one. | Reviewers checked each. Five landed on the wrong word. In chapter 1, sentence 81, the note "someone" on "einer" underlined "auf einer Matte". Those now name a longer phrase. In the rest, both occurrences mean the same. |
| Names | Siddhartha, Govinda, Kamala and the rest were underlined at their first mention in every chapter, with notes like "Siddhartha: Siddhartha". | Kept only where each name first appears in the book. 33 removed. |
