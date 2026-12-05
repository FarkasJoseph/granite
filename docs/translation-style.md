# Translation style guide

The English is an original translation made for this app, from the 1929 German, for a learner reading
German first and checking the English sentence by sentence. **Do not consult, copy or adapt any existing
translation** (Herter Norton, Mitchell, Kline, Baer, Searls, Burnham, Snow, or any other). Work only from
the German.

## The aim: close but natural

- Follow the German sentence structure and word order wherever English allows, so a learner can map words
  across. Never at the cost of grammar: the English must read as correct, natural modern English.
- Keep Rilke's images, repetitions and long sentences. If he repeats a word three times, repeat it.
  Don't improve, explain, simplify or smooth him. Don't add words that aren't in the German, and don't
  drop any. If he is vague, be vague.
- Plain modern English, formal register. No archaisms (no "thee", "whilst", "ere", "naught"), no slang,
  no modern idioms that jar with 1903 ("reach out", "process your feelings").
- Kappus's introduction is plainer prose than Rilke's; translate it in its own register.

## Alignment rules

- Exactly one English rendering per German sentence id. Never merge, split across ids, or drop.
  An English rendering may contain more than one English sentence if the German one is very long, but it
  must cover exactly that German sentence.
- Verse: Kappus's sonnet is line by line, one id per line. Translate each line so it covers that line's
  German (enjambment can carry over naturally), no rhyme, keep it plain.
- Datelines, salutations, closings and signatures each have their own id; translate them too.

## Fixed renderings

- "Sie" -> "you". "Ihr/Ihre" -> "your".
- "Sehr geehrter Herr," -> "Dear Sir,"; "Lieber und geehrter Herr," -> "Dear Sir,"; inside a sentence
  "lieber und geehrter Herr" -> "dear Sir".
- "Lieber Herr Kappus" -> "Dear Mr. Kappus"; "Mein lieber Herr Kappus" -> "My dear Mr. Kappus".
- Sign-offs: "Ihr:" / "Ihr" -> "Yours,"; "Immer Ihr" -> "Always yours,". Names unchanged
  ("Rainer Maria Rilke", "R. M. Rilke", "Franz Xaver Kappus").
- Datelines: "Paris, am 17. Februar 1903" -> "Paris, 17 February 1903"; "Rom" -> "Rome"; keep other
  place names as in German (Viareggio bei Pisa -> "Viareggio, near Pisa"; "Borgeby gård, Flädie,
  Schweden" -> "Borgeby gård, Flädie, Sweden"). "z. Z." -> "at present".
- Titles: titles of Kappus's poems are translated ("„Meine Seele“" -> "“My Soul”"). Published works keep
  their original title in curly quotes (“Mir zur Feier”, “Niels Lyhne”, “Sechs Novellen”). A gloss can
  explain a title.
- Use data/terms.json for recurring key words, and add to it when a key word recurs.

## Punctuation

- English curly quotes “ ” and ‘ ’, apostrophe ’.
- Dashes: Rilke's dashes become a spaced en dash " – " (same character as the German). Never an em dash.
- Ellipsis: "..." as in the German.
- Keep Rilke's parentheses where he has them.

## Glosses

For each German sentence, 0-4 glosses for words or phrases an intermediate (B1-B2) learner would likely
stumble on: rare or literary words, old spellings, idioms, separable verbs split across the sentence,
tricky case or word order, false friends, Rilke's own coinages. Not common words a B1 learner knows
(Haus, gehen, schön, Brief). Average around 1.5 per sentence; short simple sentences can have none.
Don't gloss the same lemma twice in one letter unless the meaning differs.

Each gloss is an object:

- `text`: the exact surface form as it appears in the German sentence (case-sensitive, contiguous).
  For a separable verb or split construction, join the parts with " … " (space, U+2026, space), in
  order, e.g. `"liegt … fern"` or `"hob … an"`. Each part must appear in the sentence as a whole word.
- `lemma`: dictionary form, in modern spelling if it differs (note the old one). Nouns without article.
- `pos`: one of `noun`, `verb`, `adj`, `adv`, `prep`, `conj`, `pron`, `particle`, `phrase`, `num`.
- `gender`: `m`, `f` or `n` for nouns (required for nouns, omit otherwise).
- `plural`: plural form for nouns (e.g. `"Kunstwerke"`), or `"-"` if it has none in normal use.
- `meaning`: what it means *in this sentence*, short (a few words), in English.
- `note` (optional, under about 140 characters): old spelling (`daß` -> modern `dass`), case government,
  idiom, register, unusual word order, subjunctive, Austrian usage, why Rilke's choice is odd.

Written by hand for this context, not dictionary dumps. Keep notes plain and short.
