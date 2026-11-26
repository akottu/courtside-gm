"use client";

import Link from "next/link";
import Icon from "@/components/Icon";
import { OpenGameRow } from "@/components/play/OpenGames";
import { LiveDot, onlineCard } from "@/components/ui";
import { modeInfo } from "@/components/home/modeInfo";
import { useAuth } from "@/lib/AuthContext";
import { useOnlineCount } from "@/lib/sitePresence";
import { useOnlineLobby, useOpenGames } from "@/lib/useOnline";

function LobbyRow({ mode }: { mode: "gauntlet" | "playoff-run" }) {
  const { lobby, size, joined, join, busy } = useOnlineLobby(mode);
  const info = modeInfo(mode === "gauntlet" ? "cut" : "playoff-run");
  return (
    <li className="flex items-center gap-3 rounded-[14px] border border-[#1f2d2d] bg-[#111a1a] px-3 py-2.5">
      <Icon name={info.icon} className="shrink-0 text-[22px]" style={{ color: info.color }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-white">
          {info.name} lobby · {lobby ? joined : "–"} of {size}
        </span>
        <span className="block truncate text-xs text-neutral-400">Rated · starts the moment it fills</span>
      </span>
      <button
        onClick={() => void join()}
        disabled={busy}
        className="min-h-10 shrink-0 rounded-[10px] bg-teal-900 px-3.5 text-[13px] font-bold text-teal-50 transition hover:bg-teal-800 disabled:opacity-50"
      >
        {lobby?.member ? "Open" : "Join"}
      </button>
    </li>
  );
}

/** Who's online, the group lobbies filling up, a couple of people waiting for a 1v1, and the way in. */
export default function OnlineNowCard({ urgent = 0 }: { urgent?: number }) {
  const { user, signInWithGoogle } = useAuth();
  const online = useOnlineCount();
  const { games, join, busy } = useOpenGames();
  const duels = (games ?? []).filter((g) => g.kind === "duel").slice(0, 2);

  return (
    <section aria-labelledby="online-h" className={`${onlineCard} flex w-full min-w-0 flex-col gap-3 p-5 sm:p-[22px]`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="online-h" className="flex items-center gap-2 text-lg font-extrabold text-white">
          Online now
          {urgent > 0 && (
            <span
              className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white"
              title="Games waiting on you"
            >
              {urgent} your move
            </span>
          )}
        </h2>
        {online !== null && online > 0 && (
          <LiveDot className="text-[13px]">
            {online} GM{online === 1 ? "" : "s"} online
          </LiveDot>
        )}
      </div>
      {user ? (
        <ul className="flex flex-col gap-2">
          <LobbyRow mode="gauntlet" />
          <LobbyRow mode="playoff-run" />
          {duels.map((g) => (
            <OpenGameRow key={g.id} g={g} compact busy={busy !== null} onJoin={() => void join(g)} />
          ))}
        </ul>
      ) : (
        <p className="text-[15px] text-neutral-300">
          Rated 1v1 games in every mode, plus group lobbies that start the moment they fill.
        </p>
      )}
      {user ? (
        <Link
          href="/play/online"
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
