"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useHomeNow } from "./HomeSeed";
import { pollDay, pollFor } from "@/domain/progression/dailyPoll";
import Icon, { EmojiIcon } from "@/components/ui/Icon";
import { splitLabel } from "@/components/play/OpenGames";
import { onlineCard } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { ago, useOpenGames, type OpenGame } from "@/hooks/useOnline";
import { ONLINE_HREF } from "@/domain/modes/catalog";

/** How full a lobby is ("6/8" → 0.75). */
const fill = (g: OpenGame) => {
  const [n, of] = (g.seats ?? "0/1").split("/").map(Number);
  return of > 0 ? n / of : 0;
};

/**
 * One line on the home page, only when there's something to jump into
 * online: someone waiting for a 1v1 (today's poll modes first), else the
 * fullest group lobby. Everything else online is on New game → Online.
 */
export default function OnlineNowCard() {
  const { user } = useAuth();
  const { games, join, busy } = useOpenGames();
  const day = pollDay(useHomeNow());
  const poll = useMemo(() => pollFor(day), [day]);
  const inPoll = (mode: string) => (poll.options as readonly string[]).includes(mode);

  const pick = useMemo(() => {
    const list = games ?? [];
    const duel = list
      .filter((g) => g.kind === "duel")
      .sort((a, b) => Number(inPoll(b.mode)) - Number(inPoll(a.mode)))[0];
    if (duel) return duel;
    return list.filter((g) => g.kind === "group").sort((a, b) => fill(b) - fill(a))[0] ?? null;
    // inPoll only changes with the day's poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, poll]);

  if (!user || !pick) return null;
  const { emoji, text } = splitLabel(pick.label);
  const [modeName] = text.split(" · ");
  return (
    <section
      aria-label="Online now"
      className={`${onlineCard} flex min-w-0 items-center gap-3 rounded-2xl px-4 py-2.5 text-sm`}
    >
      <EmojiIcon emoji={emoji} className="shrink-0 text-lg" />
      <span className="min-w-0 flex-1 truncate text-neutral-300">
        <span className="font-bold text-white">
          {pick.kind === "group" ? `${modeName} lobby` : `${pick.host} · ${modeName}`}
        </span>{" "}
        · {pick.kind === "group" ? `${pick.seats} seats · starts when full` : `waiting ${ago(pick.created)}`}
      </span>
      <Link
        href={ONLINE_HREF}
        className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-teal-300 hover:text-teal-200 sm:inline-flex"
      >
        More online <Icon name="arrow_forward" />
      </Link>
      <button
        onClick={() => void join(pick)}
        disabled={busy !== null}
        className="min-h-9 shrink-0 rounded-[10px] bg-teal-900 px-4 text-[13px] font-bold text-teal-50 transition hover:bg-teal-800 disabled:opacity-50"
      >
        {pick.kind === "group" ? "Join" : "Play"}
      </button>
    </section>
  );
}
