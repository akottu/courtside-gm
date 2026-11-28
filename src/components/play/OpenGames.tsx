"use client";

import { EmojiIcon } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { SectionLabel } from "@/components/ui";
import { categoryName } from "@/domain/simulation/stats";
import { ago, useOpenGames, type OpenGame } from "@/hooks/useOnline";

/** "🏀 Blacktop · Live · 24s" → its emoji and the rest. */
export function splitLabel(label: string): { emoji: string; text: string } {
  const [emoji, ...rest] = label.split(" ");
  return { emoji, text: rest.join(" ") };
}

/** One waiting game, as a row with a Play/Join button. */
export function OpenGameRow({
  g,
  onJoin,
  busy,
  compact = false,
}: {
  g: OpenGame;
  onJoin: () => void;
  busy: boolean;
  compact?: boolean;
}) {
  const { emoji, text } = splitLabel(g.label);
  const [modeName, ...details] = text.split(" · ");
  return (
    <li className="flex items-center gap-3 rounded-[14px] border border-[#1f2d2d] bg-[#111a1a] px-3 py-2.5">
      <EmojiIcon emoji={emoji} className="shrink-0 text-[22px]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-white">
          {g.kind === "group" ? `${modeName} lobby` : `${g.host} · ${modeName}`}
        </span>
        <span className="flex min-w-0 items-center text-xs text-neutral-400">
          {compact ? (
            <span className="truncate">
              {g.kind === "group" ? `${g.seats} seats` : details.join(" · ")} · {ago(g.created)}
            </span>
          ) : (
            <>
              <PoolLabel id={g.category || "random"} name={g.category ? categoryName(g.category) : "Random pools"} />
              <span className="shrink-0 whitespace-pre">
                {g.seats ? ` · ${g.seats} seats` : ` · ${details.join(" · ")}`} · {ago(g.created)}
              </span>
            </>
          )}
        </span>
      </span>
      <button
        onClick={onJoin}
        disabled={busy}
        className="min-h-10 shrink-0 rounded-[10px] bg-teal-900 px-3.5 text-[13px] font-bold text-teal-50 transition hover:bg-teal-800 disabled:opacity-50"
      >
        {g.kind === "group" ? "Join" : "Play"}
      </button>
    </li>
  );
}

/** Public games waiting for players. Live ones only while they're fresh. */
export default function OpenGames() {
  const { games, join, busy, error, signedIn } = useOpenGames();
  if (!signedIn) return null;
  return (
    <section aria-labelledby="open-h" className="flex w-full flex-col gap-2.5">
      <SectionLabel id="open-h">Waiting for an opponent</SectionLabel>
      {games === null ? (
        <div className="h-14 animate-pulse rounded-[14px] bg-neutral-900/70" />
      ) : games.length === 0 ? (
        <p className="rounded-[14px] border border-neutral-800 bg-[#121212] px-4 py-4 text-center text-sm text-neutral-400">
          Nobody&rsquo;s waiting right now. Find a game and you&rsquo;ll show up here for others.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {games.map((g) => (
            <OpenGameRow key={g.id} g={g} busy={busy !== null} onJoin={() => void join(g)} />
          ))}
        </ul>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </section>
  );
}
