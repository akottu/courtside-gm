# src/domain/site/: the site around the game

Pure rules for the parts of the site that aren't a game: the admin reports, share cards and link previews, trailers, notification text. The server loads the rows; these shape them. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`).

| File | Holds |
|---|---|
| `activityFeed.ts` | The admin Recent activity page: which tables each mode filter reads, and every game, puzzle, group game and Franchise signing as one feed |
| `analyticsReport.ts` | The admin analytics report: visitors and what they did per Eastern day and by hour, from funnel events and saved activity |
| `funnelReport.ts` | The admin funnel report from raw funnel events |
| `shareCards.ts` | A shared result's card: its text, its lineup's jerseys, reading it back from a share link, and the page's title and description |
| `previewJerseys.ts` | The five jerseys on the site's link preview, new each day, five teams and five colours |
| `trailers.ts` | The mode trailers on YouTube: the newest one on the site, a mode's own, and their links |
| `theme.ts` | Light and dark: the choices (System, Light, Dark), which one a browser shows (dark until light is approved, except with the preview), and the script that sets it before the page paints |
| `plainText.ts` | Text without emoji, for notifications |
