"use client";

import { fetchGameWithOwner } from "@/data/gameRecords";
import { supabase } from "@/data/supabase";
import { useAsync, type AsyncState } from "./useAsync";
import type { GameRecord } from "@/domain/gameRecord";

/** A saved game and its owner's name, for /game/<id>; data is null when there's no such game. */
export function useSavedGame(id: string): AsyncState<{ game: GameRecord; ownerName: string } | null> {
  return useAsync(async () => (supabase ? fetchGameWithOwner(supabase, id) : null), [id]);
}
