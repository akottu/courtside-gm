# src/components/site/: the site's chrome

What's around every page: the header, the notification bell, the error screen and crash reporting, the legal pages, and the small things the root layout mounts. Follows `src/components/CLAUDE.md` (props in, events out, data from hooks, looks from `kit/`).

| File | Holds |
|---|---|
| `SiteHeader.tsx` | The top bar: sign-in, the profile link, the coins, the bell (nothing when Supabase isn't configured) |
| `NotificationBell.tsx` | The bell and its list of notifications |
| `ChooseGmName.tsx` | Asks a new player to choose a GM name when theirs was taken |
| `PageError.tsx` | What an `error.tsx` shows: the crash said plainly, reported, with a retry and a way home |
| `ErrorReporter.tsx` | Reports uncaught errors and rejected promises from the page |
| `GaInternalTag.tsx` | Marks an admin's session as internal traffic for Google Analytics and the funnel |
| `PoolDataSetup.tsx` | In the root layout: gives every page the browser's way to load the player pools |
| `LegalPage.tsx` | A plain reading page for the privacy policy and terms |
| `DevNotesLink.tsx` | The home page's Dev Notes link, with a dot until the latest week is read |
| `MarkDevNotesSeen.tsx` | Opening Dev Notes clears that dot |
