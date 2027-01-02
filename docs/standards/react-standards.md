# React standards

How pages, components and hooks are written in Courtside GM (Next.js 14 App Router, React 18, Tailwind). General TypeScript rules are in [coding-standards.md](coding-standards.md); layer rules are in [architecture-standards.md](architecture-standards.md).

---

## 1. Components

- **Function components only.** No class components.
- **One exported component per file,** named like the file (`PlayerCard.tsx` exports `PlayerCard`). Small private helpers in the same file are fine.
- **Props in, events out.** A component receives data through props and reports actions through callback props (`onBid`, `onClose`). It does not fetch data or call Supabase itself.
- **Type props** with a `type` or `interface` next to the component. Optional props have sensible defaults.
- **Keep components small.** Over ~250 lines, split it into sub-components or move logic into a hook.
- **Group by feature.** Components used by one feature live in its folder (`components/draft/`, `components/group/`). Anything with a role on screen that more than one feature uses (a label, a button, a card, a board row) is a kit part in `src/components/kit/` (section 12). `components/ui/` holds the shared pieces not yet moved into the kit, and the helpers that draw nothing themselves (icons, sounds, popover placement).
- No unused props, and no components that nothing imports.

## 2. Pages (App Router)

- **A page is thin.** It reads route params, picks the components to show and exports metadata. Game logic and data loading live in hooks and domain code.
- **Server component by default.** Add `"use client"` only to files that need state, effects, event handlers or browser APIs. The usual shape is a server `page.tsx` that exports `metadata` and renders one client view component:
  ```tsx
  // app/profile/[id]/page.tsx (server component)
  export async function generateMetadata({ params }) { ... }
  export default function Page({ params }) {
    return <ProfileView userId={params.id} />;
  }
  ```
- **Every page has a title and description**, through `metadata` or `generateMetadata`. A server page exports it itself; a client page gets it from a `layout.tsx` beside it (via `app/_shared/seo.ts`), since a `"use client"` file can't export metadata.
- **Pages never import other pages.** Extract a shared component.
- **Shared chrome goes in a layout.** Pages that always show the site header live in the `app/(site)/` route group, whose `layout.tsx` renders it once (the group name isn't part of the URL). Draft screens and the match and group pages sit outside it because they hide the header during a draft; they render it themselves where they want it.
- **Loading and errors:** `app/loading.tsx` and `app/(site)/loading.tsx` show `<PageSkeleton>`; the game, match and group pages have their own `error.tsx` (via `components/site/PageError`), and the root has `error.tsx`, `not-found.tsx` and `global-error.tsx`. Don't use `<Suspense fallback={null}>`; show something.
- **Loading, not-found and error messages** use `<CenteredMessage>` (`components/ui/CenteredMessage.tsx`) rather than a hand-made centered `<main>`.

## 3. State

Pick the smallest home for each piece of state:

| State | Where it lives |
|---|---|
| Used by one component | `useState` in that component |
| Shared by a parent and a few children | Lift it to the parent; pass it down as props |
| Needed across the app (auth, current game, achievements) | A context in `hooks/`, with a `use<Name>()` accessor |
| Lives in the URL (filters, ids, tabs worth sharing) | Search params / route params |
| Comes from the server | A data hook (see §4), not copied into context |

- Don't store values you can compute from other state; compute them (with `useMemo` if it's costly).
- Contexts provide state and actions only. They don't export UI components or unrelated helpers.

## 4. Loading data

- **Components never query Supabase or call `fetch` directly.** They call a hook; the hook calls a function in the data layer.
- **Every async load handles cancellation,** so a slow, old response can't overwrite a newer one. Use `useAsync(load, deps)` (`hooks/useAsync.ts`), which drops stale results and returns `loading` / `done` / `failed`; ESLint checks its deps. A hand-written effect looks like this:
  ```tsx
  useEffect(() => {
    let active = true;
    void load(id).then((result) => {
      if (active) setData(result);
    });
    return () => {
      active = false;
    };
  }, [id]);
  ```
- **Searching for a player** uses `<PlayerSearch>` (`components/social/PlayerSearch.tsx`): it debounces typing (`useDebouncedValue`), drops stale results, and queries through `searchProfiles`, which escapes the text for PostgREST and `LIKE`. Never put typed text into `.or()` / `.ilike()` yourself.
- **Handle all three states:** loading, error and empty. "No games yet" is a real state, not a blank space.
- **Realtime subscriptions** (Supabase channels) and intervals are created in an effect and cleaned up in its return function.
- **Calls to our API as the signed-in user** go through `postAsUser` (`src/data/getAccessToken.ts`), which attaches the access token.

## 5. Effects

- An effect synchronizes with something outside React (subscriptions, timers, the document title). Don't use effects to derive state from props or other state.
- **`react-hooks/exhaustive-deps` is an error.** List every dependency. To run something only when one value changes, read the others through a ref (see `GlobalChat`'s `messagesRef`) instead of disabling the rule.
- A disabled `exhaustive-deps` line is allowed only with a comment explaining why (for example "once per finished game").

## 6. Navigation

- Internal links use `<Link href>` from `next/link`. Never a plain `<a href="/...">` for internal pages.
- Programmatic navigation uses `router.push` / `router.replace` from `next/navigation`. **Never `window.location.href = ...`** for internal pages; it reloads the whole app.
- To start a fresh game on the same route, change a `key`, never reload the page. Mode pages wrap their game in `<NewGamePerUrl>`, which remounts it when the search params change; `rerunUrl()` gives each new game its own `t` param, so "Run it back" is a `router.push(rerunUrl(...))`.
- Exceptions, each with a comment: the results page's "Play again" (its URL was `replaceState`d to `/game/<id>`, after which a client push failed), and account deletion (a full reload so nothing of the deleted account stays in memory).
- Links that come from data (notifications, shared links) are checked to be same-site paths before rendering.

## 7. Accessibility

- **Every input has a label:** a `<label htmlFor>` or an `aria-label`. A placeholder is not a label.
- **Buttons are `<button>`,** links are `<Link>`/`<a>`. No clickable `<div>`s.
- **Modals are real dialogs.** Use `<Modal labelledBy onClose>` (`components/ui/Modal.tsx`): the native `<dialog>` opened with `showModal()`, so focus stays inside, Escape and a click outside close it, the page behind is inert, and it needs no z-index.
- **No `window.alert`, `window.confirm` or `window.prompt`.** To copy text use `useCopyToClipboard()`; when the browser blocks the clipboard, show `<CopyFallback>` (the text in a selectable field).
- Images have `alt` text (`alt=""` if decorative). Icon-only buttons have an `aria-label`.
- Don't convey meaning by color alone (wins and losses also say "W" and "L" or use an icon).

## 8. Styling (Tailwind)

- **Use theme tokens, not hardcoded values.** Colors come from `tailwind.config.ts`: `bg-background` (the page), `bg-surface` / `bg-surface-sunken` (cards; inputs and wells), and `brand-*` for the site's accent (amber today; change it in one place), with `bg-brand-tint` (warm panels) and `bg-brand-selected` (a chosen option). Use `amber-*` only where a color means gold (rating tiers, CPU levels in `domain/`).
- **Font sizes come from the scale.** Small print is `text-2xs` (11px), `text-3xs` (10px), `text-4xs` (9px); no `text-[11px]`. A display size used once may stay arbitrary; give it a token when it repeats.
- **Z-index comes from the named scale:** `z-sticky` (10), `z-header` (20), `z-popover` (30), `z-float` (40), `z-overlay` (50), `z-toast` (60). Dialogs use `<Modal>`, which sits above all of them without a z-index.
- **Rule numbers in copy** come from the constants: `STARTING_BUDGET`, `ROSTER_SIZE`, `DEFAULT_POOL` (`domain/types.ts`), `SERIES_GAMES` (`domain/simulation/simulation.ts`).
- Repeated class strings (primary button, card) become a kit part (section 12), not a copied constant.
- Responsive: mobile first; add `sm:`/`md:` for larger screens.

## 9. Images and fonts

- Use `next/image` for images, except where a plain `<img>` is required (document why in a comment, as `Avatar.tsx` does).
- Fonts are loaded once in the root layout with `next/font` (`src/app/fonts/siteFonts.ts`). Don't load fonts that nothing uses.
- Text is set in a named style, one per kind of text: `font-title`, `font-cardtitle`, `font-label`, `font-player`, `font-username`, `font-money`, `font-num`… (`tailwind.config.ts` says what each is for). Body text needs no class. Never name a font in a class or style; a test checks (`tests/config/fontStyles.test.ts`). Some elements get a style by default (`globals.css`): `h1` is a title, `h2`/`h3` card titles, buttons and tabs the button style, `th` table headers, small text (`text-xs` and below) small print, all-caps text a section label. A class always wins over the default. Give an element one style class, never two.

## 10. Performance

- Large, rarely shown pieces (modals, charts, share-card generation) load with `next/dynamic` or a dynamic `import()`.
- Lists use stable `key`s from data ids, never array indexes when items can move.
- Don't wrap everything in `useMemo`/`useCallback`. Use them for expensive work or when a stable identity is actually needed (effect dependencies, memoized children).

## 11. Design details (the owner checks these closely)

Check every change at phone (390), tablet (820) and desktop (1280) widths before calling it done, and look at it, not just the code.

- **Center things vertically.** An icon, arrow or chip beside text is centered on that text's line: use `<Icon>` (never a text glyph like `→`, which sits low in condensed faces) in a flex row with `items-center`, or `self-center` in a baseline grid. Numbers in a box are centered in it both ways.
- **Same thing, same look, same component.** A roster is the court with its cards and the bench as cards (with the coach card) wherever it's shown: live, results, history. A tip is `TapTip`; a board is the standings rows. Don't build a one-off version of something that exists.
- **Type by role** (section 9): body and tips in the body font; ratings, rating adjustments and weights (×1.5) in the rating font; money, coins, power and other numbers in their number styles; player names in `font-player` (capitals); GM names in `font-username`; all-caps eyebrows in `font-label`. Small print (`text-xs` and below) is for meta lines only, never for a sentence someone is meant to read: hints like "Tap a series to…" are `text-sm` body text.
- **Matching sizes.** Things side by side line up: cards in a row are the same height (a short board shows placeholder rows or a gap row to keep its height), the ends of a rating bar are one fixed width on every card, court and bench alike, and a column of numbers shares one width.
- **Say less.** No prize amounts repeated where the standings already show them, no emojis in notifications, no labels that restate the obvious.

## 12. The UI kit: one home for every look

The kit (`src/components/kit/`, listed in its CLAUDE.md) is how "same thing, same look" stays true as the site grows.

- **Everything on screen has a role,** and each role is one kit part: text (title, card title, eyebrow, body, meta line, player name, GM name, money, rating, stat), actions (button in its variants, icon action, text link), containers (card, panel, well, dialog) and game parts (player card, court, bench, standings row, tip, chip).
- **The part is the only place its look is set:** font, size, case, letter-spacing, weight, padding, radius, border and its default colours. A screen never restates any of them.
- **Variants are a closed, typed list:** `<Button variant="primary" | "secondary" | "quiet" | "danger">`, `<Eyebrow tone="brand">`. A new look is a new variant in the part, reviewed once, never a class added at one call site.
- **`className` on a kit part is for placement only:** margin, width, grid or flex placement, `hidden`/`md:block`. Never a font, size, colour or padding; the lint rule checks.
- **Compose, don't fork.** A feature builds its piece out of kit parts (`FranchiseCard` is a `Card` with an `Eyebrow` and a `Board`). If a kit part nearly fits, add the variant or slot it lacks; don't copy it.
- **Adding a role:** only when no existing one fits. Add the part and its row in kit/CLAUDE.md, show it on the kit page, and move every hand-styled copy onto it in the same PR, so there is never an old and a new way side by side.
- **The kit page** (`/admin/kit`, admins only) shows every part in every variant (`components/admin/kitParts.tsx`; a config test checks every part is listed); check it at 390, 820 and 1280 after changing a part, since the change lands everywhere at once.
- **Light and dark** (approved 2027-01-02). Every colour that follows the theme is a token in `kit/theme.css` (`--color-*`, three RGB channels), mapped to classes in `tailwind.config.ts` (`bg-surface`, `text-kind-solo`); a screen uses the class, never a palette step or a hex value. The plan:
  1. **Tokens and the switch** (done): `domain/site/theme.ts` (System, Light, Dark; System follows `prefers-color-scheme`), kept per browser (`data/themeSetting.ts`, with `try/catch`), set on `<html data-theme>` by an inline script before the page paints (`THEME_BOOT` in the root layout), changed with `useTheme`; the switch is `profile/ThemeSetting` on the profile.
  2. **Dark stays pixel-identical while colours move onto tokens:** the neutral steps moved first (2027-01-02): text is `ink` (white, then `ink-bright`, `-soft`, `-body`, `-muted`, `-faint`, `-dim`, `-off` for neutral 100-700), borders `line` (`line-loud`, `-bold`, `-strong`, `line`, `-faint` for neutral 500-900), panel fills `panel` (`panel-strong`, `-raised`, `panel`, `-deep` for neutral 700-950); write these, never `text-neutral-400` or `text-white`. The groups sit where `neutral` sits in Tailwind's palette so class order (and so which of two clashing classes wins) is unchanged. The accent (brand amber) followed: text `text-accent` (brand-400; `-pale`, `-soft`, `-strong` for 200, 300, 500), fills `bg-accent-fill` (500; `-fill-bright` 400), borders and rings `border-accent-line` (500; `-line-bright` 400, `-line-deep` 700). Status colours next: `danger` (red: losses, errors, leaving) and `success` (emerald: wins, gains, done), by use the same way (`text-danger` 400 / `-soft` 300; `bg-danger-fill` 500, `-fill-bright` 400, `-wash` 950, `-wash-strong` 900; `border-danger-line` 500, `-line-bright` 400, `-line-deep` 900). each token's dark value is the colour it replaces (`tests/config/themeTokens.test.ts` pins them), and each move is checked with before/after screenshot diffs at 390, 820 and 1280 (zero changed pixels). `colors.hardCoded` in `measures.json` counts the colours still written into UI code (4,049 on 2027-01-02) and only goes down.
  3. **Deliberate light designs**, not inverted dark, for the court and hardwood, jerseys, the Aladin metal ratings, banners and cosmetics, the home card tones and the charts. Share images and emails stay as they are in both themes.
  4. **Players don't get light until the owner approves** light screenshots (390/820/1280) of home, draft, results, pools, a mode page, profile, match and group. Until then light shows only in a browser with the preview on (the kit page, `/admin/kit`); everyone else sees dark whatever they picked. Opening it is `LIGHT_FOR_EVERYONE` in `domain/site/theme.ts`.
- **Enforced:** outside `kit/` (and `ui/`, while it moves into the kit) a lint rule refuses any string holding a font role (`font-title`, `font-label`…, every role in `tailwind.config.ts`) or a text size (`text-xs`…, `text-[15px]`). Files not yet moved are listed in `.eslintrc.json` (the override that turns the rule off), and the list only shrinks: `tests/config/kitLint.test.ts` fails when a listed file no longer offends, and `kit.exceptionFiles` / `kit.handStyledStrings` in `measures.json` ratchet (251 files, 1,757 strings on 2027-01-02).
