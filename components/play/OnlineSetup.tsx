"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ModePicker, { isGroupChoice, type GroupModeId, type ModeChoice } from "@/components/play/ModePicker";
import { useAuth } from "@/lib/AuthContext";
import { groupAction } from "@/lib/groupClient";
import { ONLINE_GROUP_SIZE, ONLINE_LIST_HOURS } from "@/lib/groupDraft";
import { hoursLabel, ONLINE_GAUNTLET_HOURS } from "@/lib/groupGauntlet";
import { matchAction } from "@/lib/matchClient";
import { gameMode, isGameMode, type GameModeId } from "@/lib/modes";
import { LIVE_BID_SECONDS, SHOT_CLOCK_OPTIONS } from "@/lib/pvp";
import { Choice, ShotClockPicker } from "@/components/play/SetupControls";

type Pace = "async" | "live";

// Online remembers its own choices, separate from Custom Game.
const CACHE_KEY = "csgm:online-settings";

interface Saved {
  mode: ModeChoice;
  pace: Pace;
  shotClock: number;
}

function load(): Partial<Saved> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Partial<Saved>;
  } catch {
    return {};
  }
}

/**
 * Online: rated games against people you don't know yet, with a random
 * pool (pools don't change ratings, modes do). The 1v1 modes: pick the pace;
 * Quick match joins the oldest open game of that mode and pace, or opens one
 * that shows up for others. The group modes (Playoff Run, Gauntlet): there's
 * always one open lobby per mode; it starts when its seats fill, and the next
 * one opens.
 */
export default function OnlineSetup() {
  const router = useRouter();
  const { loading, user, signInWithGoogle } = useAuth();
  const [saved] = useState(load);
  const [mode, setMode] = useState<ModeChoice>(
    saved.mode && (isGroupChoice(saved.mode) || (isGameMode(saved.mode) && gameMode(saved.mode).available)) ? saved.mode : "standard"
  );
  const [pace, setPace] = useState<Pace>(saved.pace ?? "async");
  const [shotClock, setShotClock] = useState<number>(saved.shotClock ?? LIVE_BID_SECONDS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const group = isGroupChoice(mode) ? mode : null;

  if (loading) return null;
  if (!user) {
    return (
      <div className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/40 px-5 py-6 text-center">
        <p className="text-sm text-neutral-400">Sign in to play people online.</p>
        <button
          onClick={() => void signInWithGoogle()}
          className="mt-3 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-amber-400"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  function remember(next: Partial<Saved>) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ mode, pace, shotClock, ...next }));
    } catch {
      /* storage unavailable */
    }
  }

  async function run(kind: "quick" | "create") {
    setBusy(true);
    setError(null);
    const format = pace === "live" ? "live" : "rounds";
    const clock = pace === "live" ? shotClock : undefined;
    const result =
      kind === "quick"
        ? await matchAction({ op: "quick", mode: mode as GameModeId, format, shotClock: clock })
        : await matchAction({ op: "create", mode: mode as GameModeId, format, shotClock: clock, visibility: "public" });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(`/match/${result.data.id as string}`);
  }

  return (
    <div className="flex w-full flex-col gap-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 text-left">
      <ModePicker
        value={mode}
        includeGroups
        onChange={(m: ModeChoice) => {
          setMode(m);
          remember({ mode: m });
        }}
      />

      {group ? (
        <OnlineLobby mode={group} />
      ) : (
      <>
      <Choice
        label="Pace"
        value={pace}
        onChange={(v) => {
          setPace(v);
          remember({ pace: v });
        }}
        options={[
          ["async", "Async", "A day per move, like Words with Friends"],
          ["live", "Live", `Both on now; ${shotClock}s shot clock per bid`],
        ]}
      />

      {pace === "live" && (
        <ShotClockPicker
          value={shotClock}
          options={SHOT_CLOCK_OPTIONS}
          onChange={(v) => {
            setShotClock(v);
            remember({ shotClock: v });
          }}
        />
      )}

      <p className="-mt-1 text-center text-[11px] text-neutral-500">🎲 Random pool · rated as {gameMode(mode).name}</p>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          onClick={() => void run("quick")}
          disabled={busy}
          className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 disabled:opacity-50 sm:flex-[2]"
        >
          {busy ? "Finding a game…" : "Quick match"}
        </button>
        <button
          onClick={() => void run("create")}
          disabled={busy}
          className="rounded-xl border border-neutral-700 bg-neutral-800 px-4 py-2.5 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700 disabled:opacity-50 sm:flex-1"
        >
          Open a new game
        </button>
      </div>
      <p className="-mt-2 text-center text-[11px] text-neutral-600">Quick match joins the oldest open game that fits, or opens one for you.</p>
      {error && <p className="text-xs text-red-400">{error}</p>}
      </>
      )}
    </div>
  );
}

interface Lobby {
  id: string | null;
  joined: number;
  size: number;
  member: boolean;
  started: boolean;
}

/**
 * The open Online lobby for a group mode: how full it is, and a button to
 * take a seat (or go to the one you're in). Joining when there's no lobby
 * opens the next one.
 */
function OnlineLobby({ mode }: { mode: GroupModeId }) {
  const router = useRouter();
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gauntlet = mode === "gauntlet";

  const load = useCallback(async () => {
    const res = await groupAction({ op: "online_lobby", mode });
    if (res.ok) setLobby(res.data as unknown as Lobby);
  }, [mode]);

  useEffect(() => {
    setLobby(null);
    void load();
    const t = setInterval(() => void load(), 15_000);
    return () => clearInterval(t);
  }, [load]);

  async function join() {
    if (lobby?.member && lobby.id) {
      router.push(`/group/${lobby.id}`);
      return;
    }
    setBusy(true);
    setError(null);
    const res = await groupAction({ op: "online_lobby", mode, join: true });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.push(`/group/${(res.data as unknown as Lobby).id}`);
  }

  const size = lobby?.size ?? ONLINE_GROUP_SIZE;
  const joined = lobby?.joined ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-neutral-800 bg-neutral-950/50 px-4 py-3">
        <div className="flex items-baseline justify-between">
          <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">Open lobby</p>
          <p className="font-mono text-sm font-bold text-white">
            {lobby ? joined : "–"}
            <span className="text-neutral-500">/{size}</span>
          </p>
        </div>
        <div className="mt-2 flex gap-1">
          {Array.from({ length: size }, (_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full ${i < joined ? (gauntlet ? "bg-red-500" : "bg-yellow-500") : "bg-neutral-800"}`} />
          ))}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
          {gauntlet
            ? `Starts the moment ${size} GMs are in. Then everyone gets the same seven CPU rounds, Rookie to Legend, and ${hoursLabel(ONLINE_GAUNTLET_HOURS)} to play their run.`
            : `Starts the moment ${size} GMs are in. Everyone submits a sealed list on one shared pool, with ${hoursLabel(ONLINE_LIST_HOURS)} to get it in, then the teams play a bracket.`}{" "}
          A new lobby opens as soon as this one fills.
        </p>
      </div>
      <p className="-mt-1 text-center text-[11px] text-neutral-500">
        🎲 Random pool{gauntlet ? " each round" : ""} · rated as {gauntlet ? "Gauntlet" : "Playoff Run"}, against the other people in it
      </p>
      <button
        onClick={() => void join()}
        disabled={busy}
        className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
      >
        {busy ? "Joining…" : lobby?.member ? `You're in · go to the lobby` : lobby?.id ? `Join the lobby (${joined}/${size})` : "Open the next lobby"}
      </button>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
