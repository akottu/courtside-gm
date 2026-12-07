import type { GroupBid, GroupHistoryEntry, GroupState } from "@/domain/pvp/groupDraft";
import { teamSeats } from "@/domain/pvp/tagTeam";

/**
 * The player just settled in a round-by-round group draft, with every bid
 * shown: low to high with the winning one marked (in Read the Room, the
 * middle one), or in Tag Team each team's bids and the total they add up to.
 */
export default function RoundReveal({ entry, state, me }: { entry: GroupHistoryEntry; state: GroupState; me: number }) {
  const name = (seat: number) => (seat === me ? "You" : state.seats[seat].name);
  const teams = state.teams;
  const winnerName =
    entry.winner === null
      ? null
      : teams
        ? `Team ${teams[entry.winner] + 1}${me >= 0 && teams[me] === teams[entry.winner] ? " (yours)" : ""}`
        : name(entry.winner);

  if (entry.how === "requeued") {
    return (
      <Frame>
        <p className="text-sm font-semibold text-white">{entry.player.name}: nobody bid</p>
        <p className="mt-1 text-xs text-neutral-400">
          He goes to the back of the line. If everyone passes on him again, he goes to the top of the tie list for $0.
        </p>
        <Sidelines bids={entry.bids} name={name} />
      </Frame>
    );
  }

  return (
    <Frame>
      <p className="text-sm font-semibold text-white">
        {entry.player.name} <span className="text-neutral-500">→</span>{" "}
        <span className="text-brand-300">{winnerName}</span>{" "}
        <span className="text-neutral-400">
          {entry.how === "free" ? "for free (last open roster)" : `for $${entry.amountPaid}`}
        </span>
      </p>
      {teams ? (
        <TeamBids entry={entry} state={state} me={me} name={name} />
      ) : (
        entry.how !== "free" && <LineUp entry={entry} median={state.rule === "median"} name={name} />
      )}
      {entry.how === "priority" && (
        <p className="mt-2 text-2xs text-neutral-500">
          {entry.amountPaid === 0 && entry.bids.every((b) => b.passed)
            ? "Everyone passed on him twice, so he went to the top of the tie list for $0."
            : "A tie, settled by the tie list."}
        </p>
      )}
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <section
      aria-label="The last player"
      className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2.5 text-center"
    >
      <p className="mb-1 text-4xs font-bold uppercase tracking-widest text-neutral-500">Last player</p>
      {children}
    </section>
  );
}

/** Every bid low to high, the winning one marked. */
function LineUp({
  entry,
  median,
  name,
}: {
  entry: GroupHistoryEntry;
  median: boolean;
  name: (seat: number) => string;
}) {
  const live = entry.bids.filter((b) => !b.passed).sort((a, b) => a.amount - b.amount || a.seat - b.seat);
  return (
    <>
      <ol aria-label="Bids from low to high" className="mt-2 flex flex-wrap justify-center gap-1.5">
        {live.map((b) => {
          const won = b.seat === entry.winner;
          return (
            <li
              key={b.seat}
              className={`flex min-w-14 flex-col items-center rounded-lg border px-2 py-1 ${
                won ? "border-brand-400 bg-brand-500/15" : "border-neutral-800 bg-neutral-950/40"
              }`}
            >
              <span className={`font-mono text-sm font-bold ${won ? "text-brand-200" : "text-neutral-200"}`}>
                ${b.amount}
              </span>
              <span className="max-w-20 truncate text-3xs text-neutral-400">{name(b.seat)}</span>
              {won && (
                <span className="text-4xs font-bold uppercase tracking-wider text-brand-300">
                  {median ? "Middle · wins" : "Top · wins"}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-1.5 text-2xs text-neutral-500">
        {median
          ? `${live.length} bid${live.length === 1 ? "" : "s"}, low to high: the middle one wins${live.length % 2 === 0 && live.length > 1 ? " (the lower of the middle two)" : ""}.`
          : "Bids low to high: the highest wins."}
      </p>
      <Sidelines bids={entry.bids} name={name} />
    </>
  );
}

/** Tag Team: each team's bids and the total they add up to; the higher total wins. */
function TeamBids({
  entry,
  state,
  me,
  name,
}: {
  entry: GroupHistoryEntry;
  state: GroupState;
  me: number;
  name: (seat: number) => string;
}) {
  const teams = state.teams!;
  const bidOf = (seat: number) => entry.bids.find((b) => b.seat === seat);
  const total = (team: number) =>
    teamSeats(state, team).reduce((sum, seat) => {
      const b = bidOf(seat);
      return sum + (b && !b.passed ? b.amount : 0);
    }, 0);
  const order = me >= 0 ? [teams[me], 1 - teams[me]] : [0, 1];
  return (
    <div className="mt-2 grid grid-cols-2 gap-2 text-left">
      {order.map((team) => {
        const won = entry.winner !== null && teams[entry.winner] === team && entry.how !== "free";
        return (
          <div
            key={team}
            className={`rounded-lg border px-2.5 py-2 ${won ? "border-brand-400 bg-brand-500/10" : "border-neutral-800"}`}
          >
            <p className="text-3xs font-bold uppercase tracking-wider text-neutral-400">
              Team {team + 1}
              {me >= 0 && teams[me] === team ? " (yours)" : ""}
            </p>
            <ul className="mt-1 flex flex-col gap-0.5 text-2xs">
              {teamSeats(state, team).map((seat) => {
                const b = bidOf(seat);
                return (
                  <li key={seat} className="flex justify-between gap-2 text-neutral-300">
                    <span className="min-w-0 truncate">{name(seat)}</span>
                    <span className="shrink-0 font-mono">
                      {!b ? "full" : b.timedOut ? "out of time" : b.passed ? "pass" : `$${b.amount}`}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p
              className={`mt-1 flex justify-between border-t border-neutral-800 pt-1 text-xs font-bold ${won ? "text-brand-200" : "text-white"}`}
            >
              <span>Team bid</span>
              <span className="font-mono">${total(team)}</span>
            </p>
          </div>
        );
      })}
    </div>
  );
}

/** Who passed, ran out of time or sat out, under the bids. */
function Sidelines({ bids, name }: { bids: GroupBid[]; name: (seat: number) => string }) {
  const group = (pick: (b: GroupBid) => boolean) => bids.filter(pick).map((b) => name(b.seat));
  const lines = [
    ["Passed", group((b) => b.passed && !b.timedOut && !b.broke && b.dropped === undefined)],
    ["Out of time", group((b) => Boolean(b.timedOut))],
    ["Out of money, sat out", group((b) => Boolean(b.broke))],
    ["Couldn't afford their bid", group((b) => b.dropped !== undefined)],
  ] as const;
  const shown = lines.filter(([, who]) => who.length > 0);
  if (!shown.length) return null;
  return (
    <p className="mt-1 text-2xs text-neutral-500">
      {shown.map(([label, who]) => `${label}: ${who.join(", ")}`).join(" · ")}
    </p>
  );
}
