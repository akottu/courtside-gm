# Browser tests (Playwright)

Part of the `write-tests` skill. Rules: `docs/standards/testing-standards.md`.

## What's installed

- `playwright` 1.65 is a dev dependency.
- In `~/Library/Caches/ms-playwright` there is only the **headless shell** for 1.65 (`chromium_headless_shell-1255`). The full Chromium for 1.65 is not downloaded, so `headless: false` with Playwright's own browser fails with "Executable doesn't exist".
- For a visible window, use the installed **Google Chrome** with `channel: "chrome"` (it runs in a temporary profile; the user's own Chrome tabs and sign-ins aren't touched). Or download Playwright's browser once: `npx playwright install chromium` (about 150 MB; ask the user first).

## Running the smoke test

`tests/e2e/smoke/drafts.mjs` plays a standard draft and a Blacktop game through the real screens to their results, then loads `/`, `/play/cpu`, `/pools`, `/how-to-play` and a 404. About 45 s.

```bash
npm run build
npx next start -p 3130                       # in another terminal, or in the background
BASE_URL=http://localhost:3130 npm run test:e2e
pkill -f "next start -p 3130"                # stop it afterwards
```

It fails (exit 1) on any uncaught page error, a draft with nothing to click for 15 s, or no result within 2 minutes. Console errors are only counted: locally `/_vercel/insights/script.js` 404s and `/api/franchise` 503s without Supabase.

## Watching it (visible browser)

```bash
BASE_URL=http://localhost:3130 node .claude/skills/write-tests/scripts/headed.mjs
```

[scripts/headed.mjs](scripts/headed.mjs) wraps the smoke test: it opens a visible Chrome window (`channel: "chrome"`) and slows every action by 250 ms (`SLOW_MO=<ms>` to change it). The test file itself is unchanged.

## How the smoke test plays a draft (for writing new browser tests)

- Dismiss the first-visit tutorial: `page.getByRole("dialog", { name: "How to Play" })`, button `/Got it/`. It's a native `<dialog>`.
- The bid pad is digit buttons (`getByRole("button", { name: "9", exact: true })`) and a submit button named `Bid $N`. A digit above the remaining budget leaves the amount at $0.
- After a bid, the reveal ("You win the bid!", "CPU wins the bid.", "… back in the pool.", or a coin flip that lands ~1.6 s later) is on screen only ~1.7 s: grab it with `elementHandle()` rather than querying again.
- "Place here" buttons appear when a won player needs a roster slot (didn't occur in modern-day runs; that branch is still unexercised).
- The result is an `h1` matching `/YOU (WIN|LOSE)/`, e.g. "YOU WIN THE SERIES 4-0" or "YOU LOSE 17-21" (Blacktop can end at 22 after a 2 from 20).
- Prefer role, label and text locators; inputs all have `aria-label`s.

## Without Supabase vs with placeholder settings

- Locally there is no `.env.local`: `SiteHeader` renders nothing, games don't save, sign-in isn't possible.
- To see Supabase-only UI (the header) without a real project, start with placeholder values. `NEXT_PUBLIC_*` values are **inlined at build time**: for `next dev` set them on the command; for `next start` they must be set when running `next build`.

  ```bash
  NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npx next dev -p 3123
  ```

  Port 9 refuses instantly (Chrome reports `ERR_UNSAFE_PORT`), so data calls fail fast; the Supabase client retries for a few seconds before a page shows its failure state.
- Signed-in journeys need the local Supabase stack ([database.md](database.md)); they're not possible yet.

## Writing ad hoc browser checks

- Put throwaway scripts in the scratchpad, not `tests/`. A script outside the repo must import Playwright by absolute path: `import { chromium } from "<repo>/node_modules/playwright/index.mjs"`.
- Useful checks: `document.querySelector("dialog[open]")?.matches(":modal")`, focus inside a dialog (`dialog.contains(document.activeElement)`), "no full reload" (set `window.__marker = true`, navigate with `window.next.router.push(...)`, check the marker survives), `page.title()`, counting `<header class="sticky top-0` in server HTML with `curl`.
- Screenshots: `page.screenshot({ path })`, then read the PNG to look at it.
