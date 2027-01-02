# src/components/results/: after a game

The results screen's parts, shared by Standard's (`app/results`) and every mode's (`components/draft/ModeResults`): the series, saving it and the coins and rating it earned, the report card, and every way to share it. Follows `src/components/CLAUDE.md`.

## The result

| File | Holds |
|---|---|
| `SeriesResult.tsx` | The series: the result, each game, the X-Factor moments |
| `WinChanceBar.tsx` | The chance you had going in, and an Upset tag |
| `BracketView.tsx` | A playoff bracket (Playoff Run, the Franchise): connected rounds on wide screens, one round at a time on a phone |
| `FirstDraftResult.tsx` | The top of a guest's first-draft result |
| `DraftReportCard.tsx` | The report card with its Share button, on every results screen (wraps `ReportCard`) |
| `ReportCard.tsx` | The report card itself: the GM label and why, best buy, biggest overpay, money left |
| `RecapBadge.tsx` | Marks a recap as AI-written |
| `SavedGameCard.tsx` | One row of a profile's game history, opening the game's results |

## Saving and what it earned

| File | Holds |
|---|---|
| `GameSaveIndicator.tsx` | Saves a Standard game as the results mount and reports it (coins, challenge, missions, streak) |
| `ModeSaveIndicator.tsx` | The same for the alternative modes |
| `RatingResult.tsx`, `RatingLine.tsx` | A rated game's rating change, counting over from the old one |
| `DailyCapNote.tsx` | Shown when the daily coin limit took some of a game's coins |

## Sharing

| File | Holds |
|---|---|
| `ShareMenu.tsx` | One Share button opening the ways to share |
| `ShareButton.tsx` | A link whose preview is a card of the result |
| `ShareCardButton.tsx`, `generateShareCard.ts` | A picture of the result, drawn on a canvas |
| `StoryVideoButton.tsx`, `recordStory.ts`, `storyFrames.ts` | A short vertical video for a story: recording it and drawing each frame |
| `CopyScoreBlock.tsx` | The score as text to paste |
| `ChallengeCallout.tsx` | "Send a friend this lineup to beat" |
| `ChallengeButton.tsx` | Challenging a player from a profile or friends list |
