# src/components/profile/: profiles and the locker

A player's profile (public at `/profile/<id>` and `/u/<username>`, and their own at `/profile`): their record, ratings, best teams on their court, and the locker where they buy and wear their look. Follows `src/components/CLAUDE.md`.

## The profile

| File | Holds |
|---|---|
| `ProfileView.tsx` | A player's public profile: name, title, record, ratings, recent games |
| `BestTeams.tsx` | Their best teams on their court, a chip for each, swiped through |
| `LineupCourt.tsx` | One best team on their court, the starters at their spots |
| `LineupHeader.tsx` | Over that court: which team, where from, its rating and result |
| `LineupTradingCard.tsx` | A starter there as a trading card |
| `FranchiseBestSlide.tsx` | Their best Franchise team on their court |
| `InviteFriends.tsx` | Your invite link |
| `NotificationPrefs.tsx` | The daily email setting |
| `EffectsSetting.tsx` | How much courts and banners move (Full, Moments, Off) |
| `ThemeSetting.tsx` | Light or dark (System, Light, Dark); shown only where light is allowed (the preview, until the owner opens it) |
| `DeviceSetting.tsx` | A setting this browser keeps, as a card of choices (the effects and light or dark settings) |
| `DeleteAccount.tsx` | Deleting the account, confirmed by typing DELETE |

## The locker

| File | Holds |
|---|---|
| `AvatarPicker.tsx` | The locker: jerseys, name colours and rings earned through achievements, and Premium items, bought and worn |
| `LockerShowcase.tsx` | Everything a GM wears together, as others see it |
| `ShowcaseJersey.tsx` | Their jersey standing on their court in the showcase |
| `LockerPreview.tsx` | A small picture of what's worn in a slot, at its tier |
| `LockerUpgrades.tsx` | Each slot's five tiers: what each adds and costs; try any on |
| `LockerTierRow.tsx` | One tier of a worn item |
| `JerseyShop.tsx` | The Colors, Teams and Premium jerseys |
| `LegendShop.tsx` | The Legends' jerseys, earned by winning with a player, then bought |
| `JerseyNumberField.tsx` | The GM's own number on their jerseys |
| `CourtShop.tsx` | The courts in one category |
| `HeaderShop.tsx` | The banners in one category |
| `TileOverlay.tsx` | What sits over a locker tile not owned yet: a lock, how to earn it, or its price |
