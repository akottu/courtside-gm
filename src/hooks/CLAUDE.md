# src/hooks/: React state

Hooks and contexts: who's signed in, the current game, achievements, presence, and loading data for the UI.

**May import:** `data/`, `domain/`, `content/`, other hooks.
**Never:** `components/`, `app/`, `server/`. A hook returns state; it doesn't render UI. ESLint enforces this.

## Rules

- **Files start with `"use client"`.** Hook files are named `use<Name>.ts`; contexts `<Name>Context.tsx`.
- **Load through `data/`.** Several hooks still query Supabase themselves (see docs/standards/violations.md); new hooks call a `data/` function.
- **Clean up:** effects that fetch use a cancelled flag or `AbortController`; subscriptions unsubscribe.
- **Expose state, not markup.** If a context needs UI (toasts, banners), the context exposes the state and a component in `components/` renders it (see `AchievementsContext` → `components/progression/AchievementToasts`).

## Example (illustrative; `fetchCoins` stands for a `data/` function)

```ts
export function useCoinBalance() {
  const { user } = useAuth();
  const [coins, setCoins] = useState<number | null>(null);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void fetchCoins(supabase, user.id).then((n) => !cancelled && setCoins(n));
    return () => { cancelled = true; };
  }, [user]);
  return coins;
}
```
