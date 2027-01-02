# src/domain/account/: GM names

The rules for a player's GM name and username, shared by the sign-up trigger's expectations, the profile screen and the server. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`).

| File | Holds |
|---|---|
| `gmName.ts` | `GM_NAME_MIN` / `GM_NAME_MAX` (2 to 24 characters, as `db/schema/01-profiles.sql` checks) and `shortName`, the default GM name made from a Google name ("Anish Kottu" → "anishk") |
