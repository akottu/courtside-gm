# src/components/: UI

What players see. Data comes in through props or hooks; actions go out through callbacks.

**May import:** `hooks/`, `domain/` (types and pure helpers), `content/`, other components, and `data/track` / `data/reportError`.
**Never:** `server/`, `app/`, or other `data/` files (get data from a hook). ESLint enforces this; files that still break it are listed in `.eslintrc.json` and fixed in Phases 5–6.

## Folders

Each folder has its own CLAUDE.md naming every file in it.

| Folder | Holds |
|---|---|
| `kit/` | The UI kit: one component per role on screen (Eyebrow…), the only place that role's font and size are set |
| `ui/` | Shared pieces not yet in the kit (`index.tsx`'s cards and buttons, `Modal`, `CenteredMessage`…) and the art and helpers that stay (icons, jerseys, courts, sounds) |
| `site/` | Site chrome: header, notification bell, error reporter, legal page |
| `draft/` | The draft screen: board, player cards, bidding, roster |
| `results/` | After a game: series result, save indicators, rating change, sharing |
| `play/` | Choosing a game: mode pickers, setup, open games |
| `group/`, `home/`, `social/`, `profile/`, `progression/` | Group drafts; the home page; friends and chat; profile settings; achievements, streaks, leaderboards |
| `modes/` | Mode unlocks (the page gate, unlock progress and buying, the Modes tab) and the daily puzzles' screens |
| `franchise/` | The Franchise: rosters and finished months (playoffs, series, final standings) |
| `admin/` | Admin pages: the analytics dashboard and its charts, the recent-activity feed |
| `shop/` | The Shop and the lines that point to it |
| `players/` | `PoolDataGate`: a page that uses players waits for the pool data in it |

## Rules

- See [docs/standards/react-standards.md](../../docs/standards/react-standards.md).
- **Looks come from `kit/`.** A label, button, card or board row is a kit part; a feature composes kit parts and passes them placement only (react-standards §12).
- **One component per file,** named after it; keep components under ~250 lines.
- **No game numbers in copy:** read them from `domain/` constants.
- **Navigation** with `<Link>` / `router.push`, not `window.location.href`.
- **Every input has a label**; dialogs use `<Modal>`; loading and not-found messages use `<CenteredMessage>`.
- **Tailwind theme tokens** over arbitrary values: `text-2xs`, `bg-surface`, `brand-500`, `z-popover` (see react-standards §8), not `text-[11px]` or `bg-[#121212]`.

## Example (illustrative)

```tsx
export default function CoinBadge({ coins }: { coins: number }) {
  return <span className="text-brand-400">{coins} coins</span>;
}
```
