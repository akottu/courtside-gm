# src/components/ui/: shared pieces not yet in the kit

Pieces more than one feature uses. Two kinds live here (react-standards §1):

- **Parts with a look** that are moving into `kit/` role by role in refactor phase 1 (`index.tsx`'s card and button class constants, `SectionLabel`, `PageHeader`, `Coins`, `TierRating`…). Don't add new ones here: a new role is a kit part.
- **Helpers that draw nothing themselves** or draw art, not a role: icons and their sprite, the jersey and court art, sounds, popover placement. These stay.

Follows `src/components/CLAUDE.md`.

## Parts with a role on screen (moving to `kit/`)

| File | Holds |
|---|---|
| `index.tsx` | Class constants for a card, the play card and buttons (`card`, `btnPrimary`, `btnOutline`…), `SectionLabel`, `PageHeader`, `PageMain`, `LiveDot`, `ModeIcon` |
| `CenteredMessage.tsx` | A short message in the middle of the page: loading, not found, an error, with a way out |
| `PageSkeleton.tsx` | A game page's outline before its script has run |
| `Modal.tsx` | A dialog on the browser's own `<dialog>` (focus kept inside, Escape and outside clicks close it) |
| `CopyFallback.tsx` | The text in a selectable field when the clipboard is blocked |
| `TapTip.tsx` | Something small that explains itself on hover or tap, the tip floating over the page |
| `Coins.tsx` | A coin amount as the header shows a balance (`per="hr"` for a rate, `plus` for a reward) |
| `TierRating.tsx` | A player rating in its tier's metal |
| `NetAdjustment.tsx` | A player's adjustments as one coloured number, with its breakdown on tap |
| `TraitChip.tsx` | An X-Factor trait for tight spots, and its provider (`XFactorProvider`, `useTrait`) |
| `GmLabel.tsx` | A GM's name in their unlocked colour |
| `NameText.tsx` | A GM's name in their name colour at its tier |
| `GmTitle.tsx` | A GM's AI title under their name in a standings row |
| `MuteButton.tsx` | The sound toggle |
| `CountdownTimer.tsx` | A bid clock counting down, calling back when it runs out |
| `Wordmark.tsx` | The Courtside GM wordmark |

## Art and helpers

| File | Holds |
|---|---|
| `Icon.tsx` | `Icon`: a Material Symbol as SVG, 1em square in the text colour; `EmojiIcon` and `IconText` |
| `iconPaths.ts` | Generated: the Material Symbols' paths (`scripts/data/build-icons.mjs`) |
| `iconSprite.ts` | Generated: the sprite file's name (`scripts/data/build-icon-sprite.ts`) |
| `emojiIcons.ts` | The icon that stands in for an emoji |
| `BrandIcon.tsx` | Instagram's and YouTube's marks (Material Symbols has none) |
| `FlickerFlame.tsx` | A flickering flame, sized like an icon |
| `Glints.tsx` | Twinkling stars over a tier IV ring, court or banner |
| `Avatar.tsx` | A profile picture: a legend's jersey or a practice pinny in the ring worn round it, or initials |
| `PlayerSilhouette.tsx` | A team-coloured jersey with the player's number, in place of a photo |
| `PracticePinny.tsx` | A practice kit's pinny in the same frame |
| `JerseyArt.tsx`, `JerseySvg.tsx` | A locker jersey on a page, and drawing it (colours, pattern, lettering) |
| `TeamBadge.tsx` | Team crests and the small marks beside teams and pools (`TeamBadge`, `NumberJersey`, `PositionTag`, `PoolMark`, `ThemeMark`…) |
| `poolMarks.ts` | Every pool's own mark (a crest, a split crest, a jersey, a position, a symbol) |
| `CourtArt.tsx` | A half court drawn at its true shape from `domain/progression/courtPaint` |
| `CourtFloor.tsx` | A GM's court behind a roster, and `Bench` |
| `CourtHonors.tsx` | A team's honours on its floor (trophies, stars, banners) |
| `HeaderBanner.tsx` | A GM's banner behind their profile's name row, and `BannerArt` |
| `RowHeader.tsx` | A GM's banner behind their row in standings, faded under the numbers |
| `tierStyle.ts` | Class names for a rating's tier metal (text, border, ring) |
| `popoverPlace.ts` | Where a floating list goes beside what it explains, kept inside the screen |
| `sounds.ts` | The game's sounds, synthesized with Web Audio, and the mute setting |
