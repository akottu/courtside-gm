# React standards

How pages, components and hooks are written in Courtside GM (Next.js 14 App Router, React 18, Tailwind). General TypeScript rules are in [coding-standards.md](coding-standards.md); layer rules are in [architecture-standards.md](architecture-standards.md).

---

## 1. Components

- **Function components only.** No class components.
- **One exported component per file,** named like the file (`PlayerCard.tsx` exports `PlayerCard`). Small private helpers in the same file are fine.
- **Props in, events out.** A component receives data through props and reports actions through callback props (`onBid`, `onClose`). It does not fetch data or call Supabase itself.
- **Type props** with a `type` or `interface` next to the component. Optional props have sensible defaults.
- **Keep components small.** Over ~250 lines, split it into sub-components or move logic into a hook.
- **Group by feature.** Components used by one feature live in its folder (`components/draft/`, `components/group/`). Shared building blocks (button, modal, page shell, centered message) live in `src/components/ui/index`.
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
- **Every page has a title and description**, through `metadata` or `generateMetadata` in the page itself. Don't add a `layout.tsx` only for metadata.
- **Pages never import other pages.** Extract a shared component.
- **Shared chrome goes in a layout.** The site header, footer and providers belong in a `layout.tsx` (a route group such as `app/(site)/layout.tsx`), not repeated in every page.
- **Every route segment that loads data has `loading.tsx` and `error.tsx`.** The app has a root `not-found.tsx` and `global-error.tsx`. Don't use `<Suspense fallback={null}>`; show something.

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
- **Every async effect handles cancellation,** so a slow, old response can't overwrite a newer one:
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
  (A shared `useAsync` hook with this built in replaces hand-written versions in Phase 6.)
- **Search boxes debounce** input before querying (`useDebouncedValue`, Phase 6).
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
- To start a fresh game on the same route, reset state explicitly or change a `key`. Don't add `?t=${Date.now()}` to force a reload.
- Links that come from data (notifications, shared links) are checked to be same-site paths before rendering.

## 7. Accessibility

- **Every input has a label:** a `<label htmlFor>` or an `aria-label`. A placeholder is not a label.
- **Buttons are `<button>`,** links are `<Link>`/`<a>`. No clickable `<div>`s.
- **Modals are real dialogs:** `role="dialog"`, `aria-modal`, a labelled title, Escape closes it, focus moves into it and returns afterwards. Use the shared modal (or the native `<dialog>`).
- **No `window.alert`, `window.confirm` or `window.prompt`.**
- Images have `alt` text (`alt=""` if decorative). Icon-only buttons have an `aria-label`.
- Don't convey meaning by color alone (wins and losses also say "W" and "L" or use an icon).

## 8. Styling (Tailwind)

- **Use theme tokens, not hardcoded values.** Colors come from `tailwind.config.ts` (`background`, plus `brand` and `surface` tokens added in Phase 6), not `bg-[#0a0a0a]`.
- **Font sizes come from the scale.** No `text-[11px]`; use the scale (with a `text-2xs` step added in Phase 6).
- **Z-index comes from a small named scale** (base, dropdown, overlay, modal, toast), not `z-[9998]`.
- Repeated class strings (primary button, card) become a shared component in `src/components/ui/index`, not a copied constant.
- Responsive: mobile first; add `sm:`/`md:` for larger screens.

## 9. Images and fonts

- Use `next/image` for images, except where a plain `<img>` is required (document why in a comment, as `Avatar.tsx` does).
- Fonts are loaded once in the root layout with `next/font`. Don't load fonts that nothing uses.

## 10. Performance

- Large, rarely shown pieces (modals, charts, share-card generation) load with `next/dynamic` or a dynamic `import()`.
- Lists use stable `key`s from data ids, never array indexes when items can move.
- Don't wrap everything in `useMemo`/`useCallback`. Use them for expensive work or when a stable identity is actually needed (effect dependencies, memoized children).
