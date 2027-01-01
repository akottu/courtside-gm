# src/components/kit/: the UI kit

One component per role on screen, and the only place that role's look is set: its font, size, case, spacing and
shape. Screens use these and pass only a colour or a layout class, never a font or a size. See the "Rules of the
refactor" in the refactor plan and react-standards §11.

**May import:** `ui/` (Icon), `domain/` types and pure helpers.
**Never:** hooks with data, `data/`, anything sport- or mode-specific. A kit part draws; it doesn't fetch.

| Component | Role | Used for |
|---|---|---|
| `Eyebrow` | The small capitals label over a card or section | "Daily draft", "Play again", "Today's puzzles", "Your move" |
| `IconAction` | An action that is only an icon: no circle, a 36px tap area | The footer's Instagram, YouTube, sound and Dev Notes |

Adding a role: add its component and its row here, then move every hand-styled copy of it onto the component in the
same PR.
