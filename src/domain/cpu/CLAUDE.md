# src/domain/cpu/: the CPU GMs

How the computer drafts in every mode: its seven levels (Rookie to Legend), how each one sees players and bids, what it has learned per mode, and the arena the tuning scripts use to measure the levels against each other. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`): randomness only through `random(stream)` from `domain/rng.ts`.

| File | Holds |
|---|---|
| `cpu.ts` | The ladder: the levels (`CPU_LADDER`, `CPU_TIER_IDS`), their labels and colours, reading old and new difficulty ids (`parseDifficulty`, `cpuSeatTier`), group seat ids, and the classic bid used by group drafts and sealed lists |
| `cpuBrain.ts` | The brain every one-on-one mode's CPU runs: how far off its eye is, a quick bid, a look-ahead over the draft's rest, its read of the opponent, and the chance its team wins (`cpuWinChance`) |
| `cpuStrategies.ts` | What each level has learned works in each mode (written by `scripts/cpu/cpu-tuning-apply.ts` from the self-play learners) |
| `cpuStyles.ts` | Each level's play style: the bounds a learned strategy must stay inside, so the seven levels draft like seven different GMs |
| `cpuTuning.ts` | A per-mode sharpness table; empty since every mode plays the one ladder (kept for a mode that ever needs its own) |
| `cpuRating.ts` | The rated result of a game against a CPU level as the server returns it, and a Playoff Run's series read back from its saved result |
| `cpuArena.ts` | CPU against CPU on the real engine: each mode's arena setup (`ARENA_SETUPS`: its deal, start and round), one draft (`duel`, `duelDraft`), many (`arena`); used by `scripts/cpu/` and the bots' games |
| `arenaElo.ts` | The ratings the levels aim at (`ELO_TARGETS`), the win chance a rating edge means, and fitting an Elo per level from the arena's results |
| `groupBrain.ts` | The CPU seats in group drafts (Playoff Run, Read the Room): the group bid, the stronger levels' look-ahead, and reading the room |
| `giveTakeBrain.ts` | The CPU in Give and Take: what a pair of players is worth to each side, and its bid |
| `mysteryBrain.ts` | The CPU in Mystery: it knows only what a person would (the pool, the revealed players, the hints it bought) |
| `people.ts` | How people draft, fitted from real Standard games, as a bidder the CPU can practise against; and replaying a recorded draft |
