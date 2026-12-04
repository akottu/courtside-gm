"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/ui/Icon";
import { modeInfo } from "@/components/home/modeInfo";
import { btnTeal, onlineCard } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { ONLINE_LIST_HOURS } from "@/domain/pvp/groupDraft";
import { hoursLabel, ONLINE_GAUNTLET_ROUND_HOURS, roundHoursLabel } from "@/domain/pvp/groupGauntlet";
import { matchAction } from "@/hooks/matchClient";
import { GAME_MODES, gameMode, isGameMode, type GameModeId } from "@/domain/modes/modes";
import type { GroupLobbyMode } from "@/domain/modes/modes";
import { useOnlineLobby } from "@/hooks/useOnline";
import { useModeStatuses } from "@/hooks/useModeStatuses";
import ModeUnlockActions from "@/components/modes/ModeUnlockActions";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// Online remembers its own choices, separate from Custom Game.
const CACHE_KEY = "csgm:online-settings";

interface Saved {
  mode: string;
}

function load(): Partial<Saved> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Partial<Saved>;
  } catch {
    return {};
  }
}

/**
 * Online's 1v1 finder: rated games against people you don't know yet, with a
 * random pool (pools don't change ratings, modes do). Pick the mode;
 * Find joins the oldest open game that fits, or opens one that shows up for
 * others. The group modes have their own lobby cards (LobbyCard).
 */
export default function OnlineSetup() {
  const router = useRouter();
  const { loading, user, signInWithGoogle } = useAuth();
  const [saved] = useState(load);
  const [mode, setMode] = useState<GameModeId>(
    saved.mode && isGameMode(saved.mode) && gameMode(saved.mode).available ? saved.mode : "standard",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unlocks = useModeStatuses();

  if (loading) return null;
  if (!user) {
    return (
      <section className={`${onlineCard} flex w-full flex-col gap-3 p-5 text-center sm:p-[22px]`}>
        <p className="text-[15px] text-neutral-200">Rated games against real GMs, in every mode. Sign in to play.</p>
        <button onClick={() => void signInWithGoogle()} className={`${btnTeal} mx-auto`}>
          Sign in to play online
        </button>
      </section>
    );
  }

  function remember(next: Partial<Saved>) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ mode, ...next }));
    } catch {
      /* storage unavailable */
    }
  }

  async function run(kind: "quick" | "create") {
    setBusy(true);
    setError(null);
    // Always async (a day a move): live games still play, but there aren't
    // enough people on at once to find one.
    const result =
      kind === "quick"
        ? await matchAction({ op: "quick", mode, format: "rounds" })
        : await matchAction({ op: "create", mode, format: "rounds", visibility: "public" });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(`/match/${result.data.id as string}`);
  }

  const def = gameMode(mode);
  const locked = unlocks.modes?.find((x) => x.id === mode && !x.unlocked) ?? null;
  return (
    <section aria-labelledby="find-h" className={`${onlineCard} flex w-full flex-col gap-4 p-5 text-left sm:p-[22px]`}>
      <h2 id="find-h" className="text-xl font-extrabold text-white">
        Find a 1v1
      </h2>
      <div role="group" aria-label="Mode" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {GAME_MODES.filter((m) => m.available).map((m) => {
          const on = m.id === mode;
          const info = modeInfo(m.id);
          return (
            <button
              key={m.id}
              aria-pressed={on}
              onClick={() => {
                setMode(m.id);
                remember({ mode: m.id });
              }}
              className={`inline-flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-3.5 text-left text-sm font-semibold transition ${
                on ? "text-white" : "border-[#1f2d2d] bg-[#0f1717] text-neutral-300 hover:border-[#2f4545]"
              }`}
              style={on ? { borderColor: info.color, background: `${info.color}1f` } : undefined}
            >
              <Icon name={info.icon} className="shrink-0" style={{ color: info.color }} />{" "}
              <span className="truncate">{m.name}</span>
              {!unlocks.isOpen(m.id) && <Icon name="lock" className="ml-auto shrink-0 text-neutral-500" />}
            </button>
          );
        })}
      </div>
      <p className="-mt-1 text-sm text-neutral-300">{def.tagline}</p>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-[13px] text-neutral-400">
          <Icon name="casino" /> Random pool · a day a move · rated as {def.name}
        </p>
      </div>
      {locked ? (
        <ModeUnlockActions status={locked} buy={unlocks.buy} />
      ) : (
        <button onClick={() => void run("quick")} disabled={busy} className={`${btnTeal} min-h-[60px] text-xl`}>
          <Icon name="bolt" /> {busy ? "Finding a game…" : `Find a ${def.name} game`}
        </button>
      )}
      <p className={`-mt-1 text-center text-xs text-neutral-400 ${locked ? "hidden" : ""}`}>
        Joins the oldest open game that fits, or opens one others can join. Some GMs are AI GMs, so there&apos;s always
        a game.{" "}
        <button
          onClick={() => void run("create")}
          disabled={busy}
          className="font-semibold text-teal-300 underline-offset-2 hover:underline"
        >
          Open a new game instead
        </button>
      </p>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </section>
  );
}

/** The open Online lobby for a group mode: seats filling up, and a button to take one. */
export function LobbyCard({ mode }: { mode: GroupLobbyMode }) {
  const { user, signInWithGoogle } = useAuth();
  const { lobby, size, joined, join, busy, error } = useOnlineLobby(mode);
  const cut = mode === "gauntlet";
  const info = modeInfo(cut ? "cut" : mode);
  return (
    <article className={`${onlineCard} flex flex-col gap-3 p-[18px]`}>
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <Icon name={info.icon} className="text-[26px]" style={{ color: info.color }} />
          <div>
            <h3 className="text-lg font-extrabold text-white">{info.name} lobby</h3>
            <p className="text-[13px] text-neutral-400">
              {cut
                ? "Lowest team score is cut each round"
                : mode === "read-the-room"
                  ? "One pool, sealed lists, the median bid wins each player"
                  : mode === "tag-team"
                    ? "2v2: you and a partner share a budget and a roster"
                    : "One pool, sealed lists, then everyone plays everyone"}
            </p>
          </div>
        </div>
        {user && (
          <span className="font-mono text-[15px] font-bold text-teal-300">
            {lobby ? joined : "–"}/{size}
          </span>
        )}
      </div>
      {user && (
        <div className="flex flex-wrap gap-1.5" role="img" aria-label={`${joined} of ${size} seats taken`}>
          {Array.from({ length: size }, (_, i) => (
            <span
              key={i}
              className={`h-7 w-7 rounded-full ${i < joined ? "border-2 border-teal-400 bg-teal-900" : "border-2 border-dashed border-[#2a3a3a]"}`}
            />
          ))}
        </div>
      )}
      <p className="text-[13px] text-neutral-300">
        {cut
          ? `${cap(roundHoursLabel(ONLINE_GAUNTLET_ROUND_HOURS))} per round · a random pool each round · starts the moment it fills`
          : mode === "tag-team"
            ? "One player at a time · team chat · starts the moment four GMs are in"
            : `${hoursLabel(ONLINE_LIST_HOURS)} to send your list · rated by where you finish · starts the moment it fills`}
      </p>
      {user ? (
        <button onClick={() => void join()} disabled={busy} className={btnTeal}>
          {busy
            ? "Joining…"
            : lobby?.member
              ? "You're in · open the lobby"
              : lobby?.id
                ? "Join · rated"
                : "Open the next lobby"}
        </button>
      ) : (
        <button onClick={() => void signInWithGoogle()} className={btnTeal}>
          Sign in to play
        </button>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </article>
  );
}
