"use client";

import { resignedGame } from "@/domain/modes/resign";
import type { ActiveGame } from "./activeGame";
import { clearActiveGame } from "./activeGame";
import { postAsUser } from "./getAccessToken";
import { saveModeGame } from "./modeSave";
import type { GameMode } from "@/domain/modes/modeRecord";

/**
 * Resigns the unfinished game against the CPU: saves it as a resigned loss
 * with what each side had drafted, has the server rate it (a loss on your
 * rating against that CPU level; no coins), and forgets it. Returns the saved
 * game's id, or null when it couldn't be saved (signed out, or offline): it's
 * forgotten either way, as you asked to stop playing it.
 */
export async function resignGame(game: ActiveGame): Promise<string | null> {
  const draft = game.draft;
  if (!draft) {
    clearActiveGame(game.path);
    return null;
  }
  const challengeWeek = (game.extra as { challengeWeek?: string | null } | undefined)?.challengeWeek ?? null;
  const saved = await saveModeGame({
    mode: game.mode as GameMode | "cpu",
    category: draft.category,
    challengeWeek,
    ...resignedGame(draft, game.mode),
  }).catch(() => null);
  clearActiveGame(game.path);
  if (!saved?.ok) return null;
  // The rating moves when the game is claimed (the server pays a resigned game nothing).
  await postAsUser("/api/games/rewards", { gameId: saved.id, flow: "mode", difficulty: draft.difficulty }).catch(
    () => null,
  );
  return saved.id;
}
