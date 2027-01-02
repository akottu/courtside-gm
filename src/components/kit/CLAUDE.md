# src/components/kit/: the UI kit

One component per role on screen, and the only place that role's look is set: its font, size, case, spacing and
shape. Screens use these and pass only a colour or a layout class, never a font or a size. See react-standards §12 (the kit) and §11 (the design details).

**May import:** `ui/` (Icon), `domain/` types and pure helpers.
**Never:** hooks with data, `data/`, anything sport- or mode-specific (a mode kind's colour is a look, so `ModeName` owns it). A kit part draws; it doesn't fetch.

| Component | Role | Used for |
|---|---|---|
| `Eyebrow` | The small capitals label over a card or section | "Daily draft", "Play again", "Today's puzzles", "Your move" |
| `Title` | A page's or a screen's title, in the title font (three sizes: hero, page, message) | Every page's h1, a run's header (Gauntlet, The Cut), "Match not found" |
| `ModeName` | A mode's or a pool's name in the mode font (Bungee Inline); with `kind`, in its kind's colour (`KIND_COLORS`: 1v1 amber, Solo rose, Group lime, Puzzle violet) | Mode names in kind colour on the small lines (Your games, challenges, the match and saved-game headers, best teams, New game's Settings card and footer); mode tiles on New game (white: the kind headings group them, owner 2027-01-02), the home Play again card (white), pool names (`PoolLabel`, the pools page: never a kind colour), the opponent choices |
| `theme.css` | The colour tokens (`--color-*`) every themed colour comes from: dark values (the site's own, unchanged) and light's (a draft until approved); `tailwind.config.ts` maps classes to them: text `text-ink` (white) to `text-ink-off`, borders `border-line-loud` to `border-line-faint` (`border-line` the usual), panel fills `bg-panel-strong` to `bg-panel-deep` (`bg-panel` the usual), the accent by use (`text-accent`, `bg-accent-fill`, `border-accent-line` and their steps), status by use (`text-danger`, `bg-success-fill`, `border-danger-line`…), `bg-surface`, `text-kind-solo` | Every colour that follows light and dark |
| `IconAction` | An action that is only an icon: no circle, a 36px tap area | The footer's Instagram, YouTube, sound and Dev Notes |

Adding a role: add its component and its row here, add it in every variant to `admin/kitParts.tsx` (the kit page,
`/admin/kit`), then move every hand-styled copy of it onto the component in the same PR.

**The lint rule.** Outside `kit/` (and `ui/`, while its parts move here), ESLint refuses a string holding a font role
(`font-label`, every role `tailwind.config.ts` defines) or a text size (`text-xs`…`text-9xl`, `text-[15px]`): the
`no-restricted-syntax` override in `.eslintrc.json`. Files that still set their own are listed in the override after
it, which turns the rule off for them; the list only shrinks (`tests/config/kitLint.test.ts` fails when a listed file
no longer offends). `kit.exceptionFiles` and `kit.handStyledStrings` in `measures.json` count what's left.
