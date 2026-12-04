import type { GroupHistoryEntry, GroupState } from "@/domain/pvp/groupDraft";

/** One line of a group draft's history, from seat `me`'s point of view. */
export function describeRound(h: GroupHistoryEntry, state: GroupState, me: number): string {
  const n = (seat: number) => (seat === me ? "You" : state.seats[seat].name);
  // Tag Team: players go to a team, for the total of its GMs' bids.
  const teams = state.teams;
  const won = (seat: number) =>
    teams ? `Team ${teams[seat] + 1}${me >= 0 && teams[me] === teams[seat] ? " (yours)" : ""}` : n(seat);
  if (h.how === "free") return `${h.player.name} → ${won(h.winner!)} (free, last open roster)`;
  if (h.how === "requeued") {
    const late = h.bids.filter((b) => b.timedOut).map((b) => n(b.seat));
    return `${h.player.name} — everyone passed, back of the line${late.length ? ` · out of time: ${late.join(", ")}` : ""}`;
  }
  const bids = h.bids
    .filter((b) => !b.passed || b.dropped !== undefined)
    .map((b) => (b.dropped !== undefined ? `${n(b.seat)} $${b.dropped} dropped` : `${n(b.seat)} $${b.amount}`))
    .join(", ");
  const how =
    h.how === "priority"
      ? h.amountPaid === 0 && !bids
        ? " (everyone passed twice → priority)"
        : " (tie → priority)"
      : "";
  const late = h.bids.filter((b) => b.timedOut).map((b) => n(b.seat));
  const lateNote = late.length ? ` · out of time: ${late.join(", ")}` : "";
  return `${h.player.name} → ${won(h.winner!)} for $${h.amountPaid}${how}${bids ? ` · ${bids}` : ""}${lateNote}`;
}
