import { buildGameRecord, type NewGameRecord } from "@/domain/gameRecord";
import type { DraftState } from "@/domain/draft/draft";
import { isCpuSeatId } from "@/domain/cpu/cpu";
import { isUuid } from "@/domain/ids";
import { generateSeriesNarrative } from "@/domain/recap/narrative";
import type { SeriesResult } from "@/domain/simulation/simulation";
import type { GroupResults, GroupState } from "./groupDraft";
import { flipSeries, personalizeRecap } from "./pvp";

/**
 * A finished group game's series as each player's own saved games (games
 * rows): mode "group", match_mode the group's mode, group_match_id the group.
 * One row per series a player played, from their side, against that
 * opponent's roster. They're history only: Best Teams, game history,
 * achievements and stats read them; coins, ratings, missions and unlocks
 * don't (group games already pay through their own tables).
 *
 * group_series names the series within the group, so the rows are written
 * once: (group_match_id, user_id, group_series) is unique.
 */

/** games.mode for every group game's rows. */
export const GROUP_GAME_MODE = "group";

/** The group modes as Best Teams and the catalog know them (The Cut is "group-gauntlet"). */
function groupGameMode(mode: string): string {
  return mode === "gauntlet" ? "group-gauntlet" : mode;
}

/**
 * A seat that can own a games row: an account (a person or an AI GM). Not a
 * CPU seat ("cpu-<tier>-<uuid>") and not a guest, whose id isn't an account's uuid.
 */
export const isAccountSeat = (userId: string): boolean => !isCpuSeatId(userId) && isUuid(userId);

interface GroupRef {
  id: string;
  mode: string;
}

/** The seats on a seat's side: itself, or in Tag Team everyone on its team (they share the roster). */
function sideOf(state: GroupState, seat: number): number[] {
  if (!state.teams) return [seat];
  const team = state.teams[seat];
  return state.seats.map((_, s) => s).filter((s) => state.teams![s] === team);
}

const sideName = (state: GroupState, seats: number[]) => seats.map((s) => state.seats[s].name).join(" & ");

function row(
  group: GroupRef,
  state: GroupState,
  userId: string,
  mine: number,
  theirs: number[],
  series: SeriesResult,
  key: string,
): NewGameRecord {
  const userRoster = state.seats[mine].roster;
  const cpuRoster = state.seats[theirs[0]].roster;
  const opponent = sideName(state, theirs);
  return {
    ...buildGameRecord({
      userId,
      category: state.category,
      userRoster,
      cpuRoster,
      history: [],
      series,
      recapText: personalizeRecap(generateSeriesNarrative(series, userRoster, cpuRoster), opponent),
      recapSource: "template",
    }),
    mode: GROUP_GAME_MODE,
    match_mode: groupGameMode(group.mode),
    opponent_name: opponent,
    group_match_id: group.id,
    group_series: key,
  };
}

/**
 * Every account's rows for a finished bracket or round-robin group (Playoff
 * Run, Sealed List, Read the Room, Tag Team): each series it played, both
 * sides, byes left out.
 */
export function groupSeriesRows(group: GroupRef, state: GroupState, results: GroupResults): NewGameRecord[] {
  const all = [
    ...(results.games ?? []).map((s, i) => ({ s, key: `rr${i}` })),
    ...results.rounds.flatMap((round, r) => round.map((s, m) => ({ s, key: `r${r}m${m}` }))),
  ];
  const out: NewGameRecord[] = [];
  for (const { s, key } of all) {
    if (s.b === null || !s.series) continue;
    const a = sideOf(state, s.a);
    const b = sideOf(state, s.b);
    for (const seat of a)
      if (isAccountSeat(state.seats[seat].userId))
        out.push(row(group, state, state.seats[seat].userId, seat, b, s.series, key));
    const flipped = flipSeries(s.series);
    for (const seat of b)
      if (isAccountSeat(state.seats[seat].userId))
        out.push(row(group, state, state.seats[seat].userId, seat, a, flipped, key));
  }
  return out;
}

/**
 * One account's finished round of The Cut against the CPU, as a games row (an
 * elimination round, which plays no series, has none).
 */
export function cutRoundRow(
  group: GroupRef,
  userId: string,
  round: number,
  draft: DraftState,
  series: SeriesResult | null,
): NewGameRecord | null {
  if (!series || !isAccountSeat(userId)) return null;
  return {
    ...buildGameRecord({
      userId,
      category: draft.category,
      userRoster: draft.userRoster,
      cpuRoster: draft.cpuRoster,
      history: draft.history,
      series,
      recapText: generateSeriesNarrative(series, draft.userRoster, draft.cpuRoster),
      recapSource: "template",
    }),
    mode: GROUP_GAME_MODE,
    match_mode: groupGameMode(group.mode),
    group_match_id: group.id,
    group_series: `cut${round}`,
  };
}
