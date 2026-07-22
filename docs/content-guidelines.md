# Content Guidelines

## Editorial standard

Every clue must be written specifically for WordX. Do not scrape, import, translate, or lightly reword a commercial question bank. Avoid brand names, living-person trivia, copyrighted catchphrases, offensive terms, stereotypes, and facts likely to expire.

A clue should point to one fair single-word answer in its selected language. Prefer a concise definition or concrete relationship. Avoid alternate spellings, inflections with equal claim, unexplained abbreviations, and clues that reveal most of the answer. Category and difficulty should reflect the reasoning burden rather than obscurity alone.

## Language

- Preserve authored `answerDisplay`; compute `answerNormalized` with the domain utility.
- Turkish uses `tr-TR` casing and must preserve `i/İ` versus `ı/I`, plus ç, ğ, ö, ş, and ü.
- English MVP answers use the basic English alphabet.
- Answers contain letters only, with no internal spaces, hyphens, apostrophes, or punctuation.
- Save text as UTF-8 and NFC-normalize answers before validation.

## Review checklist

1. The clue and answer are original, respectful, stable, and age-appropriate.
2. A fluent speaker has checked grammar and ambiguity.
3. The normalized answer is unique within its language.
4. Category, difficulty, and active/publication state are intentional.
5. The clue does not depend on an image, sound, brand, or inaccessible cultural assumption.
6. Automated Zod fixture validation and tests pass.
