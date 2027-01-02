import Eyebrow from "@/components/kit/Eyebrow";
import type { GroupHistoryEntry } from "@/domain/pvp/groupDraft";

/**
 * Every bid on one player, as a ladder: highest at the top, each a bar as long
 * as the bid, the winning one marked. In Read the Room the winner is the
 * middle rung, so the bids above it read "too high" and below it "too low".
 */
export default function BidLadder({
  entry,
  median,
  name,
  me,
}: {
  entry: GroupHistoryEntry;
  median: boolean;
  name: (seat: number) => string;
  me: number;
}) {
  const live = entry.bids.filter((b) => !b.passed).sort((a, b) => b.amount - a.amount || a.seat - b.seat);
  const top = Math.max(1, ...live.map((b) => b.amount));
  const winAt = live.findIndex((b) => b.seat === entry.winner);
  if (live.length === 0) return null;
  return (
    <div className="w-full">
      <ol
        aria-label={`Bids from high to low${median ? ", the middle one wins" : ", the highest wins"}`}
        className="flex flex-col"
      >
        {live.map((b, i) => {
          const won = i === winAt;
          const side = winAt < 0 ? null : i < winAt ? "above" : i > winAt ? "below" : null;
          return (
            <li key={b.seat} className="relative">
              {median && i === winAt && i > 0 && (
                <Eyebrow size="xs" className="py-0.5 text-right text-ink-dim">
                  ↑ too high
                </Eyebrow>
              )}
              <div
                className={`grid grid-cols-[minmax(0,6.5rem)_1fr_2.5rem] items-center gap-2 rounded-lg px-2 py-1 ${
                  won ? "bg-accent-fill/15 ring-1 ring-accent-line-bright" : ""
                }`}
              >
                <span
                  className={`truncate text-left text-xs ${won ? "font-bold text-accent-pale" : b.seat === me ? "font-semibold text-ink" : "text-ink-muted"}`}
                >
                  {name(b.seat)}
                </span>
                <span className="h-2.5 overflow-hidden rounded-full bg-panel-raised" aria-hidden>
                  <span
                    className={`block h-full rounded-full ${won ? "bg-accent-fill-bright" : side === "above" ? "bg-neutral-500" : "bg-neutral-600"}`}
                    style={{ width: `${Math.max(4, (b.amount / top) * 100)}%` }}
                  />
                </span>
                <span
                  className={`text-right font-money text-sm ${won ? "font-bold text-accent-pale" : "text-ink-body"}`}
                >
                  ${b.amount}
                </span>
              </div>
              {won && (
                <Eyebrow size="xs" className="pb-0.5 pt-0.5 text-center text-accent-soft">
                  {median
                    ? `Middle of ${live.length}${live.length % 2 === 0 && live.length > 1 ? " (lower of the two)" : ""} · wins`
                    : "Top bid · wins"}
                </Eyebrow>
              )}
              {median && i === winAt && i < live.length - 1 && (
                <Eyebrow size="xs" className="py-0.5 text-right text-ink-dim">
                  ↓ too low
                </Eyebrow>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
