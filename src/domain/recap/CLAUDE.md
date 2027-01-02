# src/domain/recap/: recaps and the report card

The words after a game: the series story written from templates (the recap when the AI one isn't available, and for head-to-head games), what the AI recap is given, and the draft report card. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`).

| File | Holds |
|---|---|
| `narrative.ts` | The template recap of a series (`generateSeriesNarrative`) or of one Blacktop game (`generateGameNarrative`), filled in from the results |
| `recapTemplates.ts` | The banks of phrasings the template recap picks one line from each (openers, how the series went, the final, mismatches) |
| `recapShared.ts` | What the browser sends for an AI recap and the server builds its prompt from: the players, the format, and splitting the answer into headline and story |
| `reportCard.ts` | The results screen's report card: a GM label and why, the best buy, the biggest overpay and the money left, by fixed rules |
