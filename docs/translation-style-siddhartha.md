# Translation style: Hesse, *Siddhartha*

Everything in `translation-style.md` applies here too (close but natural, alignment, punctuation, glosses),
with "Rilke" read as "Hesse" and "letter" as "chapter". This file adds what is specific to *Siddhartha*.

**Do not consult, copy or adapt any published English translation** (Hilda Rosner, Joachim Neugroschel,
Susan Bernofsky, Sherab Chödzin Kohn, the Project Gutenberg English text, or any other). Work only from
the German. If a sentence arrives in your head already worded the way a published translation has it,
translate it again from the German.

## Hesse's voice

- Hesse writes in long chains of clauses joined by commas and "und", with parallel phrases and words
  repeated on purpose ("Schon verstand er …, … Schon verstand er …"; "wenn sie ihn sah, wenn sie ihn
  schreiten, wenn sie ihn niedersitzen … sah"). Keep the chains, the parallels and the repetitions. Keep
  his commas where English reads them as deliberate; use a semicolon only where a comma would look like
  a mistake.
- The German is plain but slightly archaic (ward, sprach, Jüngling, Weib, dem Flusse). The English is
  plain, calm and timeless: no archaisms (no thee/thou, hath, spake, ere, lo, behold), no modern idiom.
- "sprach" as a speech tag -> "said"; "sprach das Om" -> "spoke the Om". "ward" -> "was" or "became".
- Inverted openings ("Sprach Siddhartha:", "Antwortete Govinda:") -> normal English order ("Siddhartha
  said:", "Govinda answered:"). Gloss the inversion once per chapter.
- Speech: German „…“ and ‚…‘ become English “…” and ‘…’. A quotation that spans several sentences keeps
  its marks on the sentences where the German has them.

## Names and Indian words

- Names stay as Hesse spells them: Siddhartha, Govinda, Gotama, Kamala, Kamaswami, Vasudeva, Jetavana,
  Savathi, Sakyamuni, Prajapati, Agni, Vishnu. Where his spelling is only German spelling of a word English
  spells differently, use the English: Krischna -> Krishna, Lakschmi -> Lakshmi, Maja -> Maya,
  Nirwana -> Nirvana, Upanishaden -> Upanishads, Chandogya-Upanishad -> Chandogya Upanishad.
- Brahmane -> Brahmin (the priest caste); Brahman -> Brahman (the world-soul). Keep them apart.
- Om and OM as printed. Atman, Samana, Sansara unchanged.
- Gloss an Indian word the first time it appears in a chapter, with a few words of explanation (pos
  `noun`, with gender and plural like any noun). Gloss a character's name only where it first appears in
  the book, or where its form needs explaining.

## Fixed renderings

See the entries marked `"book": "siddhartha"` in `data/terms.json` (the entries without a `book` are the
Rilke letters' list). The ones that come up most:

- der Erhabene -> the Exalted One; der Vollendete -> the Perfected One; der Ehrwürdige -> the Venerable One;
  der Buddha -> the Buddha. Vocative "o Erhabener" -> "O Exalted One"; "o Govinda" -> "O Govinda".
- das Ich -> the self (Nicht-Ich -> not-self, Ichsein -> being a self); das Selbst -> the Self (capital S:
  the self that is Atman). The pronoun ich is just "I".
- die Lehre -> the teaching; Versenkung -> absorption; Betrachtung -> contemplation; Erlösung ->
  deliverance; Erleuchtung -> enlightenment; Einheit -> unity; Kindermenschen -> child people.
- "Lieber" as a form of address -> "my dear"; "siehe" -> "look".

## Titles and dedications

Chapter titles are in `tools/books.py`. The two dedications have their own sentence ids; translate them
plainly.

## Output

`data/build/siddhartha/en/<chapter>.json`, in the same shape as the Rilke files:

    {"section": "c1", "sentences": [{"id": "c1.001", "en": "…", "glosses": [ … ]}, …]}

One entry per German sentence, in order. Check it with `python tools/check_translation.py siddhartha c1`.
