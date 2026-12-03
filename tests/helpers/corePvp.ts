/**
 * Starting-state builders for head-to-head modes beyond Standard (Nomination,
 * Deficit), the elimination Gauntlet's entries, and bot clocks. Every builder
 * takes its own seed or ids, so each test owns its data. Nothing here asserts.
 */
import { joinPatch } from "@/domain/pvp/pvpEngine";
import type { MatchRow } from "@/domain/pvp/pvp";
import type { GameModeId } from "@/domain/modes/modes";
import type { GauntletEntry, GauntletRoundLog } from "@/domain/pvp/groupGauntlet";
import type { Side } from "@/domain/types";
import { apply, GUEST, newMatch } from "./pvp";

/** A joined round-by-round match in `mode` (the mode's own draft, made from the match seed). */
export function modeMatch(seed: string, mode: GameModeId, category = "all-decades"): MatchRow {
  const m = { ...newMatch(seed, category), mode };
  return apply(m, joinPatch(m, GUEST, "Sam"));
}

/** A joined Nomination match where `first` puts the first player up (the coin flip overridden). */
export function nominationMatch(seed: string, first: Side = "user"): MatchRow {
  const m = modeMatch(seed, "nomination");
  const s = m.state!;
  return { ...m, state: { ...s, nomination: { ...s.nomination!, next: first } } };
}

/** A joined Deficit match whose host starts with `host` dollars and guest with `guest` (nothing spent yet). */
export function deficitMatch(seed: string, host: number, guest: number): MatchRow {
  const m = modeMatch(seed, "deficit");
  return { ...m, state: { ...m.state!, userBudget: host, cpuBudget: guest } };
}

/** A Gauntlet entry (elimination or legacy) with these log lines, still playing unless `status` says otherwise. */
export function entryWith(
  id: string,
  log: Partial<GauntletRoundLog>[] = [],
  status: GauntletEntry["status"] = "playing",
): GauntletEntry {
  return {
    userId: id,
    name: id,
    cpu: false,
    status,
    inRound: null,
    log: log.map((l, i) => ({ round: i + 1, won: true, userWins: 4, cpuWins: 1, gap: 0, ...l })),
  };
}
