"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ModePicker, { type ModeChoice } from "@/components/play/ModePicker";
import { useAuth } from "@/lib/AuthContext";
import { matchAction } from "@/lib/matchClient";
import { gameMode, isGameMode, type GameModeId } from "@/lib/modes";
import { LIVE_BID_SECONDS, SHOT_CLOCK_OPTIONS } from "@/lib/pvp";
import { Choice, ShotClockPicker } from "@/components/play/SetupControls";

type Pace = "async" | "live";

// Online remembers its own choices, separate from Custom Game.
const CACHE_KEY = "csgm:online-settings";

interface Saved {
  mode: GameModeId;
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
 * Online: rated 1v1 against someone you don't know yet. Pick the mode and
 * the pace; the pool is always random (pools don't change ratings, modes
 * do). Quick match joins the oldest open game of that mode and pace, or
 * opens one that shows up for others.
 */
export default function OnlineSetup() {
  const router = useRouter();
  const { loading, user, signInWithGoogle } = useAuth();
  const [saved] = useState(load);
  const [mode, setMode] = useState<GameModeId>(isGameMode(saved.mode) && gameMode(saved.mode).available ? saved.mode : "standard");
  const [pace, setPace] = useState<Pace>(saved.pace ?? "async");
  const [shotClock, setShotClock] = useState<number>(saved.shotClock ?? LIVE_BID_SECONDS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        ? await matchAction({ op: "quick", mode, format, shotClock: clock })
        : await matchAction({ op: "create", mode, format, shotClock: clock, visibility: "public" });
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
        onChange={(m: ModeChoice) => {
          setMode(m as GameModeId);
          remember({ mode: m as GameModeId });
        }}
      />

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
    </div>
  );
}
