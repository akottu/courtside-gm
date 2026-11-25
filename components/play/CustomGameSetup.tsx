"use client";

import { IconText } from "@/components/Icon";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Avatar from "@/components/Avatar";
import ModePicker, { GAUNTLET_CHOICE, isGroupChoice, type ModeChoice } from "@/components/play/ModePicker";
import PoolPicker from "@/components/play/PoolPicker";
import { Chips, Choice, Label, ShotClockPicker } from "@/components/play/SetupControls";
import { useAuth } from "@/lib/AuthContext";
import { CPU_TIER_IDS, type CpuDifficulty } from "@/lib/cpu";
import { groupAction } from "@/lib/groupClient";
import { matchAction } from "@/lib/matchClient";
import { DEFAULT_GAUNTLET_ROUND_HOURS, GAUNTLET_ROUND_HOURS_OPTIONS, isGauntletRoundHours, roundHoursLabel } from "@/lib/groupGauntlet";
import { gameMode, isGameMode, XFACTOR_MODES } from "@/lib/modes";
import { LIVE_BID_SECONDS, SHOT_CLOCK_OPTIONS } from "@/lib/pvp";
import { pickRandomPool } from "@/lib/randomPool";
import { supabase } from "@/lib/supabase";

type Opponent = "link" | "player" | "cpu";
type Pace = "async" | "live";
type Bidding = "rounds" | "sealed";

// Custom Game remembers its own choices, separate from Online.
const CACHE_KEY = "csgm:custom-settings";

interface Saved {
  mode: ModeChoice;
  opponent: Opponent;
  difficulty: CpuDifficulty;
  groupSize: number;
  gauntletHours: number;
  xfactor: "off" | "on";
  pace: Pace;
  shotClock: number;
  bidding: Bidding;
  category: string;
}

function load(): Partial<Saved> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Partial<Saved>;
  } catch {
    return {};
  }
}

const TIER_NAMES: Record<string, string> = {
  rookie: "Rookie",
  pro: "Pro",
  starter: "Starter",
  "all-star": "All-Star",
  superstar: "Superstar",
  "hall-of-fame": "HOF",
  legend: "Legend",
};

interface Target {
  id: string;
  display_name: string;
  avatar_url: string | null;
  username?: string | null;
}

/** Where a CPU game of each mode is played (they're the single-player screens). */
function cpuRoute(mode: string, category: string, difficulty: CpuDifficulty): string {
  const q = `?category=${encodeURIComponent(category)}&diff=${difficulty}&from=custom`;
  return mode === "standard" ? `/draft${q}` : `/${mode}${q}`;
}

/**
 * Custom Game: every setting in one place. Mode first (Playoff Run is the
 * group game), then who you're playing (anyone with the link, a specific
 * player you challenge, or a CPU at any difficulty), group size, pace and
 * shot clock, bidding style, and any pool you've unlocked. Games against
 * people are rated by mode (groups aren't rated yet); games against a CPU
 * are practice.
 */
export default function CustomGameSetup() {
  const router = useRouter();
  const params = useSearchParams();
  const { loading, user, signInWithGoogle } = useAuth();
  const [saved] = useState(load);
  const savedMode =
    (saved.mode && isGroupChoice(saved.mode)) || (isGameMode(saved.mode) && gameMode(saved.mode).available) ? saved.mode : "standard";
  // ?mode=gauntlet (and any other mode id) preselects the mode, e.g. from the home page's Gauntlet card.
  const urlMode = params.get("mode") as ModeChoice | null;
  const fromUrl = urlMode && (isGroupChoice(urlMode) || (isGameMode(urlMode) && gameMode(urlMode).available)) ? urlMode : null;
  const [mode, setMode] = useState<ModeChoice>(fromUrl ?? savedMode ?? "standard");
  const [opponent, setOpponent] = useState<Opponent>(saved.opponent ?? "link");
  const [difficulty, setDifficulty] = useState<CpuDifficulty>(saved.difficulty ?? "starter");
  const [groupSize, setGroupSize] = useState(saved.groupSize ?? 4);
  const [gauntletHours, setGauntletHours] = useState<number>(isGauntletRoundHours(saved.gauntletHours) ? saved.gauntletHours : DEFAULT_GAUNTLET_ROUND_HOURS);
  const [pace, setPace] = useState<Pace>(saved.pace ?? "async");
  const [xfactorPick, setXfactorPick] = useState<"off" | "on">(saved.xfactor === "on" ? "on" : "off");
  const [shotClock, setShotClock] = useState<number>(saved.shotClock ?? LIVE_BID_SECONDS);
  const [bidding, setBidding] = useState<Bidding>(saved.bidding ?? "rounds");
  const [category, setCategory] = useState<string>(saved.category ?? "random");
  const [target, setTarget] = useState<Target | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Arriving from a profile's or friend's Challenge button: ?challenge=<user id>.
  const challengeId = params.get("challenge");
  useEffect(() => {
    if (!challengeId || !supabase) return;
    void supabase
      .from("profiles")
      .select("id, display_name, avatar_url, username")
      .eq("id", challengeId)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setTarget(data as Target);
        setOpponent("player");
        setMode((m) => (isGroupChoice(m) ? "standard" : m));
      });
  }, [challengeId]);

  if (loading) return null;
  if (!user) {
    return (
      <div className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/40 px-5 py-6 text-center">
        <p className="text-sm text-neutral-400">Sign in to set up a custom game.</p>
        <button
          onClick={() => void signInWithGoogle()}
          className="mt-3 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-amber-400"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const isGroup = isGroupChoice(mode);
  const isGauntlet = mode === GAUNTLET_CHOICE;
  const def = isGroup ? null : gameMode(mode);
  const vsCpu = !isGroup && opponent === "cpu";
  // X-Factor: any 1v1 mode but Mystery, in Custom Games only.
  const xfactorAllowed = Boolean(def && XFACTOR_MODES.includes(def.id));
  const xfactor = xfactorAllowed && xfactorPick === "on";
  // A Playoff Run drafts every GM from one pool; Gauntlet rounds are 1v1 drafts.
  const minPlayers = isGroup && !isGauntlet ? groupSize * 5 : (def?.poolSize ?? 10);
  const canSeal = (isGroup && !isGauntlet) || (def?.sealed ?? false);
  // Gauntlet runs are played on your own time, so there's no pace to pick.
  const format = isGauntlet ? "rounds" : pace === "live" ? "live" : canSeal ? bidding : "rounds";

  function remember(next: Partial<Saved>) {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ mode, opponent, difficulty, groupSize, gauntletHours, xfactor: xfactorPick, pace, shotClock, bidding, category, ...next })
      );
    } catch {
      /* storage unavailable */
    }
  }

  async function create() {
    setError(null);
    if (!isGroup && opponent === "player" && !target) {
      setError("Pick who you're challenging first.");
      return;
    }
    const pool = category === "random" ? null : category;

    // vs CPU with X-Factor on: the any-mode CPU game screen.
    if (vsCpu && def && xfactor) {
      const q = new URLSearchParams({ mode: def.id, category: pool ?? pickRandomPool(def.poolSize), diff: difficulty, from: "custom" });
      router.push(`/cpu-game?${q.toString()}`);
      return;
    }
    // vs CPU: the single-player screen for the mode, with your pool and tier.
    if (vsCpu && def) {
      router.push(cpuRoute(def.id, pool ?? pickRandomPool(def.poolSize), difficulty));
      return;
    }

    setBusy(true);
    const result = isGroup
      ? await groupAction({
          op: "create",
          mode: isGauntlet ? "gauntlet" : "playoff-run",
          hours: isGauntlet ? gauntletHours : undefined,
          // Gauntlet with no pool picked: a random pool each round.
          category: isGauntlet ? pool : (pool ?? pickRandomPool(groupSize * 5)),
          size: groupSize,
          visibility: "private",
          format,
          hostPlays: false,
        })
      : await matchAction({
          op: "create",
          mode: def!.id,
          category: pool,
          format,
          shotClock: pace === "live" ? shotClock : undefined,
          visibility: "private",
          inviteeId: opponent === "player" ? target?.id : undefined,
          ...(xfactor ? { xfactor: true } : {}),
        });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(`/${isGroup ? "group" : "match"}/${result.data.id as string}`);
  }

  const ratedNote = isGroup
    ? `Rated as ${isGauntlet ? "Gauntlet" : "Playoff Run"} by where you finish among the people in it · fill empty seats with CPUs from the lobby`
    : vsCpu
      ? `Practice against the CPU · not rated${xfactor ? " · ✨ X-Factor" : ""}`
      : xfactor
        ? "✨ X-Factor games are for fun · not rated"
        : `Rated as ${def!.name}`;

  const cta = busy
    ? "Creating…"
    : isGroup
      ? `Create ${isGauntlet ? "Gauntlet" : "Playoff Run"} & get invite link`
      : vsCpu
        ? `Play vs ${TIER_NAMES[difficulty]} CPU`
        : opponent === "player"
          ? target
            ? `Send challenge to ${target.display_name}`
            : "Send challenge"
          : "Create & get invite link";

  return (
    <div className="flex w-full flex-col gap-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 text-left">
      <ModePicker
        value={mode}
        includeGroups
        onChange={(m) => {
          setMode(m);
          remember({ mode: m });
        }}
      />

      {isGroup ? (
        <Chips
          label={isGauntlet ? "How many GMs" : `How many GMs · pool of ${groupSize * 5}`}
          value={groupSize}
          options={[2, 3, 4, 5, 6, 7, 8]}
          onChange={(n) => {
            setGroupSize(n);
            remember({ groupSize: n });
          }}
        />
      ) : (
        <>
          <Choice
            label="Opponent"
            value={opponent}
            onChange={(v) => {
              setOpponent(v);
              remember({ opponent: v });
            }}
            options={[
              ["link", "Invite link", "Anyone with the link or code"],
              ["player", "A player", "Challenge someone by name"],
              ["cpu", "CPU", "Practice at any difficulty"],
            ]}
          />
          {opponent === "player" && <PlayerSearch target={target} onPick={setTarget} meId={user.id} />}
          {opponent === "cpu" && (
            <Chips
              label="CPU difficulty"
              value={difficulty}
              options={CPU_TIER_IDS as unknown as CpuDifficulty[]}
              render={(d) => TIER_NAMES[d] ?? d}
              onChange={(d) => {
                setDifficulty(d);
                remember({ difficulty: d });
              }}
            />
          )}
        </>
      )}

      {isGauntlet && (
        <>
          <Chips
            label="Time to play each round"
            value={gauntletHours}
            options={[...GAUNTLET_ROUND_HOURS_OPTIONS]}
            render={(h) => (h === 24 ? "1 day" : h === 1 ? "1 hour" : `${h} hours`)}
            onChange={(h) => {
              setGauntletHours(h);
              remember({ gauntletHours: h });
            }}
          />
          <p className="-mt-1 rounded-xl border border-red-500/20 bg-red-500/5 px-3 py-2 text-[11px] leading-relaxed text-neutral-400">
            Last GM standing. Each round everyone drafts the same pool against the same CPU, and the lowest team score goes
            out (tied for last, more money left survives). The CPU climbs from Rookie to Legend as the field shrinks. A
            round moves on once everyone&rsquo;s played it, or after {roundHoursLabel(gauntletHours)}.
          </p>
        </>
      )}

      {!vsCpu && !isGauntlet && (
        <Choice
          label="Pace"
          value={pace}
          onChange={(v) => {
            setPace(v);
            remember({ pace: v });
          }}
          options={[
            ["async", "Async", "A day per move, like Words with Friends"],
            ["live", "Live", isGroup ? "Everyone on now, on the clock" : `Both on now; ${shotClock}s shot clock per bid`],
          ]}
        />
      )}

      {!vsCpu && !isGroup && pace === "live" && (
        <ShotClockPicker
          value={shotClock}
          options={SHOT_CLOCK_OPTIONS}
          onChange={(v) => {
            setShotClock(v);
            remember({ shotClock: v });
          }}
        />
      )}

      {!vsCpu && !isGauntlet && pace === "async" && canSeal && (
        <Choice
          label="Bidding"
          value={bidding}
          onChange={(v) => {
            setBidding(v);
            remember({ bidding: v });
          }}
          options={[
            ["rounds", "Round by round", "One player at a time; each is a surprise"],
            ["sealed", "Sealed list", "Bid on the whole pool in one turn"],
          ]}
        />
      )}

      {xfactorAllowed && (
        <Choice
          label="X-Factor"
          value={xfactorPick}
          options={[
            ["off", "Off", "Players as they are"],
            ["on", "On", "Every player gets a trait that may fire each game"],
          ]}
          onChange={(v) => {
            setXfactorPick(v);
            remember({ xfactor: v });
          }}
        />
      )}

      <PoolPicker
        category={category}
        setCategory={(c) => {
          setCategory(c);
          remember({ category: c });
        }}
        minPlayers={minPlayers}
        randomNote={isGauntlet ? "A different random pool every round, the same for everyone" : undefined}
      />

      <p className="-mt-1 text-center text-[11px] text-neutral-500"><IconText text={ratedNote} /></p>

      <button
        onClick={() => void create()}
        disabled={busy}
        className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
      >
        {cta}
      </button>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

/** Find a player by name or username to challenge. */
function PlayerSearch({ target, onPick, meId }: { target: Target | null; onPick: (t: Target | null) => void; meId: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Target[]>([]);

  async function search(q: string) {
    setQuery(q);
    const trimmed = q.trim().replace(/[%,()]/g, "");
    if (!supabase || trimmed.length < 2) {
      setResults([]);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, username")
      .or(`display_name.ilike.%${trimmed}%,username.ilike.%${trimmed}%`)
      .neq("id", meId)
      .limit(5);
    setResults((data ?? []) as Target[]);
  }

  if (target) {
    return (
      <div>
        <Label>Challenging</Label>
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/5 px-3 py-2">
          <Avatar name={target.display_name} url={target.avatar_url} size={28} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{target.display_name}</p>
            {target.username && <p className="truncate text-[10px] text-neutral-500">@{target.username}</p>}
          </div>
          <button onClick={() => onPick(null)} className="shrink-0 text-xs font-semibold text-neutral-500 hover:text-white">
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <Label>Who are you challenging?</Label>
      <input
        type="text"
        placeholder="Search by name or username…"
        value={query}
        onChange={(e) => void search(e.target.value)}
        className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-amber-500/50"
      />
      {query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-neutral-700 bg-neutral-900 shadow-xl">
          {results.length === 0 ? (
            <p className="px-3 py-3 text-center text-xs text-neutral-500">No players found</p>
          ) : (
            results.map((r) => (
              <button
                key={r.id}
                onClick={() => {
                  onPick(r);
                  setQuery("");
                  setResults([]);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-neutral-800/60"
              >
                <Avatar name={r.display_name} url={r.avatar_url} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-white">{r.display_name}</p>
                  {r.username && <p className="truncate text-[10px] text-neutral-500">@{r.username}</p>}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
