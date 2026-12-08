import { boughtAt } from "@/domain/modes/stockMarket";
import type { DraftState } from "@/domain/draft/draft";
import type { Side } from "@/domain/types";
import type { PlayerNote } from "./NoteChip";

/** Stock Market: how a player has moved since `side` bought him ("▲ +3", "▼ −2", "±0"). */
export function marketNote(state: DraftState, side: Side, slotIndex: number): PlayerNote | undefined {
  const entry = (side === "user" ? state.userRoster : state.cpuRoster)[slotIndex];
  if (!state.market || !entry) return undefined;
  const bought = boughtAt(state, side, entry.player.id);
  if (bought === null) return undefined;
  const change = entry.player.rating - bought;
  if (change === 0) return { text: "±0", tone: "plain" };
  return change > 0 ? { text: `▲ +${change}`, tone: "star" } : { text: `▼ −${-change}`, tone: "dim" };
}
