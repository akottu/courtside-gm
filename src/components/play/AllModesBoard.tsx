"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Avatar from "@/components/ui/Avatar";
import { EmojiIcon, IconText } from "@/components/ui/Icon";
import { KIND_ORDER, type ModeInfo } from "@/domain/modes/catalog";
import type { ModeLeaderRow } from "@/hooks/useModeStandings";
import { useModeLeaders } from "@/hooks/useModeLeaders";

/** A leader's number: Gauntlet's best streak 🔥, Playoff Run's titles 🏆, otherwise the board's first column (a rating). */
const leaderValue = (row: ModeLeaderRow, modeId: string) =>
  row.best_streak != null
    ? `${row.best_streak} 🔥`
    : modeId === "playoff-run"
      ? `${row.stats?.[0]?.text ?? 0} 🏆`
      : (row.stats?.[0]?.text ?? `${row.net_wins}`);

/** Who leads each mode the player could pick; tapping one picks it. */
export default function AllModesBoard({ modes, onPick }: { modes: ModeInfo[]; onPick: (id: string) => void }) {
  const leaders = useModeLeaders(modes.map((m) => m.id));
  return (
    <div>
      <p className="mb-2 text-xs text-neutral-500">Who leads each mode. Tap one to pick it.</p>
      {/* In the picker's order: Solo, Heads up, then Group. */}
      <div className="flex flex-col gap-3">
        {KIND_ORDER.map((group) => {
          const inGroup = modes.filter((m) => m.kind === group.kind);
          if (inGroup.length === 0) return null;
          return (
            <section key={group.kind} aria-label={group.name}>
              <Eyebrow as="h3" size="xs" className="mb-1 px-2 text-neutral-500">
                {group.name}
              </Eyebrow>
              <ul className="flex flex-col gap-1">
                {inGroup.map((m) => {
                  const top = leaders?.[m.id];
                  return (
                    <li key={m.id}>
                      <button
                        onClick={() => onPick(m.id)}
                        className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/5"
                      >
                        <EmojiIcon emoji={m.emoji} className="shrink-0 text-[17px]" style={{ color: m.color }} />
                        <span className="w-28 shrink-0 truncate text-sm font-bold text-white sm:w-32">{m.name}</span>
                        {!leaders ? (
                          <span className="h-4 flex-1 animate-pulse rounded bg-neutral-900" />
                        ) : top ? (
                          <>
                            <Avatar name={top.display_name} url={top.avatar_url} size={20} />
                            <span className="min-w-0 flex-1 truncate text-xs text-neutral-300">{top.display_name}</span>
                            <span className="shrink-0 font-num text-xs font-bold text-brand-400">
                              <IconText text={leaderValue(top, m.id)} />
                            </span>
                          </>
                        ) : (
                          <span className="flex-1 text-xs text-neutral-600">No one yet</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
