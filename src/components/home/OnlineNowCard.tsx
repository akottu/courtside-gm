"use client";

import type { GroupLobbyMode } from "@/domain/modes/modes";
import Link from "next/link";
import { useMemo } from "react";
import { useHomeNow } from "./HomeSeed";
import { HOSTABLE_POLL_MODES, LOBBY_POLL_MODES, pollDay, pollFor } from "@/domain/progression/dailyPoll";
import { setupHref } from "@/data/lastSetup";
import Icon, { EmojiIcon } from "@/components/ui/Icon";
import { splitLabel } from "@/components/play/OpenGames";
import { onlineCard } from "@/components/ui";
import { modeInfo } from "./modeInfo";
import { useAuth } from "@/hooks/AuthContext";
import { ago, useOnlineLobby, useOpenGames, type OpenGame } from "@/hooks/useOnline";
import { ONLINE_HREF } from "@/domain/modes/catalog";

const tile = "flex min-w-0 flex-col gap-2 rounded-[14px] border border-[#1f2d2d] bg-[#111a1a] p-3";
const tileBtn =
  "mt-auto min-h-10 rounded-[10px] bg-teal-900 px-3.5 text-[13px] font-bold text-teal-50 transition hover:bg-teal-800 disabled:opacity-50";

function LobbyTile({ mode }: { mode: GroupLobbyMode }) {
  const { lobby, size, joined, join, busy } = useOnlineLobby(mode);
  const info = modeInfo(mode === "gauntlet" ? "cut" : mode);
  return (
    <li className={tile}>
      <Icon name={info.icon} className="text-[22px]" style={{ color: info.color }} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-white">{info.name} lobby</span>
        <span className="block truncate text-xs text-neutral-400">
          {lobby ? joined : "–"} of {size} · starts when full
        </span>
      </span>
      <button onClick={() => void join()} disabled={busy} className={tileBtn}>
        {lobby?.member ? "Open" : "Join"}
      </button>
    </li>
  );
}

function DuelTile({ g, onJoin, busy }: { g: OpenGame; onJoin: () => void; busy: boolean }) {
  const { emoji, text } = splitLabel(g.label);
  const [modeName, ...details] = text.split(" · ");
  return (
    <li className={tile}>
      <EmojiIcon emoji={emoji} className="text-[22px]" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-white">
          {g.host} · {modeName}
        </span>
        <span className="block truncate text-xs text-neutral-400">{[...details, ago(g.created)].join(" · ")}</span>
      </span>
      <button onClick={onJoin} disabled={busy} className={tileBtn}>
        Play
      </button>
    </li>
  );
}

/** Today's poll mode when it isn't online yet: play it against the CPU. */
function PollCpuTile({ mode }: { mode: string }) {
  const info = modeInfo(mode);
  return (
    <li className={tile}>
      <Icon name={info.icon} className="text-[22px]" style={{ color: info.color }} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-white">{info.name}</span>
        <span className="block truncate text-xs text-neutral-400">In today&rsquo;s poll · vs CPU for now</span>
      </span>
      <Link
        href={setupHref({ mode, category: null, difficulty: "starter" })}
        className={`${tileBtn} inline-flex items-center justify-center`}
      >
        Try it
      </Link>
    </li>
  );
}

/** An empty spot: start a rated game others can join. */
function StartTile() {
  return (
    <li className={`${tile} border-dashed`}>
      <Icon name="add" className="text-[22px] text-teal-300" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-white">Start a game</span>
        <span className="block truncate text-xs text-neutral-400">Any mode · someone joins</span>
      </span>
      <Link href={ONLINE_HREF} className={`${tileBtn} inline-flex items-center justify-center`}>
        Start
      </Link>
    </li>
  );
}

/** Who's online, the group lobbies filling up, a couple of people waiting for a 1v1, and the way in. */
export default function OnlineNowCard({ urgent = 0 }: { urgent?: number }) {
  const { user, signInWithGoogle } = useAuth();
  const { games, join, busy } = useOpenGames();
  // Four games, two by two: both group lobbies, then 1v1s waiting for an
  // opponent (one in today's poll modes first: the bots keep one open), with
  // "Start a game" in any empty spot. If neither poll mode can be played
  // online yet, a spot offers it against the CPU.
  const day = pollDay(useHomeNow());
  const poll = useMemo(() => pollFor(day), [day]);
  const inPoll = (mode: string) => (poll.options as readonly string[]).includes(mode);
  const pollOnline = poll.options.some((m) => HOSTABLE_POLL_MODES.includes(m) || LOBBY_POLL_MODES.includes(m));
  const duels = (games ?? [])
    .filter((g) => g.kind === "duel")
    .sort((a, b) => Number(inPoll(b.mode)) - Number(inPoll(a.mode)))
    .slice(0, pollOnline ? 3 : 2);

  return (
    <section aria-labelledby="online-h" className={`${onlineCard} flex w-full min-w-0 flex-col gap-3 p-5 sm:p-[22px]`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="online-h" className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">
          Online now
        </h2>
        {urgent > 0 && (
          <span
            className="shrink-0 rounded-full bg-red-500 px-2 py-0.5 text-2xs font-bold text-white"
            title="Games waiting on you"
          >
            {urgent} your move
          </span>
        )}
      </div>
      {user ? (
        <ul className="grid flex-1 auto-rows-fr grid-cols-2 gap-2">
          <LobbyTile mode="gauntlet" />
          {duels.map((g) => (
            <DuelTile key={g.id} g={g} busy={busy !== null} onJoin={() => void join(g)} />
          ))}
          {!pollOnline && <PollCpuTile mode={poll.options[0]} />}
          {Array.from({ length: (pollOnline ? 2 : 1) - duels.length }, (_, i) => (
            <StartTile key={`start-${i}`} />
          ))}
        </ul>
      ) : (
        <p className="text-[15px] text-neutral-300">
          Rated 1v1 games in every mode, plus group lobbies that start the moment they fill.
        </p>
      )}
      {user ? (
        <Link
          href={ONLINE_HREF}
          className="mt-auto flex min-h-12 items-center justify-center gap-2 rounded-[14px] border border-teal-400 text-[15px] font-bold text-teal-200 transition hover:bg-teal-400/10"
        >
          Find a rated game <Icon name="arrow_forward" />
        </Link>
      ) : (
        <button
          onClick={() => void signInWithGoogle()}
          className="mt-auto flex min-h-12 items-center justify-center gap-2 rounded-[14px] border border-teal-400 text-[15px] font-bold text-teal-200 transition hover:bg-teal-400/10"
        >
          <Icon name="login" /> Sign in to play online
        </button>
      )}
    </section>
  );
}
