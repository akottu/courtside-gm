# src/components/admin/: the admin pages

What an admin sees at `/admin/activity`, `/admin/analytics` and `/admin/kit`: everything played on the site and who came to it. The routes check the caller is an admin; these only draw. Follows `src/components/CLAUDE.md` (props in, events out, data from hooks, looks from `kit/`).

| File | Holds |
|---|---|
| `AdminTabs.tsx` | The tabs between the admin pages |
| `ActivityDashboard.tsx` | Everything anyone has played, newest first, with its filters |
| `ActivityGameRow.tsx` | One play in that feed: who, the mode and pool, the opponent, the result; opens the play's results |
| `AnalyticsDashboard.tsx` | Visitors, signed-in visitors and what they did, per day and by hour |
| `AnalyticsReportView.tsx` | The analytics report for an audience (real users, the AI GMs, or both) |
| `AnalyticsDayTable.tsx` | Every day in the range as a row; tap one for its hours |
| `AnalyticsTile.tsx` | One number with a line under it |
| `AudienceFilter.tsx` | Real users, AI GMs, or both |
| `BarChart.tsx` | Bars for one or two series over days or hours, with the numbers on hover or focus |
| `RankedList.tsx` | A short ranked list: the top eight names and counts |
| `KitPage.tsx` | The UI kit page: every kit part in every variant (admins only, asked of the server with `useIsAdmin`) |
| `KitShowcase.tsx` | Its body: a card a part, each variant drawn and labelled |
| `ThemePreview.tsx` | The kit page's light preview: light on for this browser only, with the light or dark switch |
| `kitParts.tsx` | `KIT_PARTS`: every part in `src/components/kit` and its variants, as the kit page shows them (a config test checks every part is there) |
