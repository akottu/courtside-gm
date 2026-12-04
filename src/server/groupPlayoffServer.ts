/**
 * Playoff Run and Sealed List on the server: playing a sealed-list draft out
 * and settling the finish (Playoff Run's bracket, Sealed List's round robin). Shared by the group route and the daily job that closes
 * groups whose clock ran out.
 */
import "server-only";
import {
  allPassList,
  bracketPlaces,
  resolveGroupDraft,
  type GroupLine,
  type GroupResults,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { GROUP_RATING_KEYS } from "@/domain/pvp/groupRatings";
import { playGroupFinish } from "@/domain/pvp/groupRoundRobin";
import {
  groupModeOf,
  groupSeedOf as seedOf,
  isSealedGroupMode,
  isCpuSeat,
  settleGroup,
  writeGroup as write,
  type GroupRow,
  type MemberRow,
} from "./groupServer";
import { withSeed } from "@/domain/rng";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Settles a finished Playoff Run, once, by whoever won the final write. The
 * humans are rated against each other by how far they got in the bracket,
 * with the point differential in the series they lost breaking ties.
 */
export async function rateGroup(
  db: SupabaseClient,
  match: GroupRow,
  final: GroupState,
  results: GroupResults,
  cpuIds: Set<string> = new Set(),
): Promise<void> {
  const mode = groupModeOf(match);
  const roundRobin = isSealedGroupMode(mode);
  // A round robin's places already break ties (point differential); a bracket's are by round.
  const fine = roundRobin ? { place: results.place } : bracketPlaces(results);
  await settleGroup(
    db,
    match,
    final.seats.map((s, seat) => ({
      userId: s.userId,
      place: fine.place[seat],
      shownPlace: results.place[seat],
      // A seat the CPU was playing at the end can lose rating but never gain it.
      cpuControlled: cpuIds.has(s.userId) && !isCpuSeat(s.userId),
    })),
    {
      ratingKey:
        mode === "read-the-room"
          ? GROUP_RATING_KEYS.room
          : mode === "sealed-list"
            ? GROUP_RATING_KEYS.sealed
            : GROUP_RATING_KEYS.playoff,
      label: mode === "read-the-room" ? "Read the Room" : mode === "sealed-list" ? "Sealed List" : "Playoff Run",
      winnerName: final.seats[results.champion]?.name ?? "Someone",
    },
  );
}

/** Plays the draft and the bracket once every list is in (or forced), then rates it. */
export async function resolve(
  db: SupabaseClient,
  match: GroupRow,
  members: MemberRow[],
  force: boolean,
): Promise<void> {
  const state = match.state;
  if (match.status !== "active" || !state) return;
  if (!force && !members.every((m) => m.submitted)) return;
  const { data: rows } = await db.from("group_lists").select("user_id, list").eq("match_id", match.id);
  const lists: GroupLine[][] = state.seats.map(
    (seat) =>
      ((rows ?? []).find((r) => r.user_id === seat.userId)?.list as GroupLine[] | undefined) ?? allPassList(state),
  );
  const seed = await seedOf(db, match.id);
  const { final, results } = withSeed(seed, () => {
    const final = resolveGroupDraft(state, lists);
    return { final, results: playGroupFinish(groupModeOf(match), final) };
  });
  if (!(await write(db, match, { status: "done", state: final, results }))) return; // someone else resolved it
  await rateGroup(db, match, final, results);
}
