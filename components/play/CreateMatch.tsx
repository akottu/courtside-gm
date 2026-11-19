"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { useCoins } from "@/lib/useCoins";
import { useWins } from "@/lib/useWins";
import { isPoolUnlocked, POOL_CONDITIONS, poolDisplayInfo } from "@/lib/poolUnlocks";
import { poolSize } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { groupAction } from "@/lib/groupClient";
import { matchAction } from "@/lib/matchClient";
import { LIVE_BID_SECONDS } from "@/lib/pvp";

type Size = "duel" | "group";
type Pace = "async" | "live";

const CACHE_KEY = "courtside-create-settings";

interface CachedSettings {
  size: Size;
  groupSize: number;
  pace: Pace;
  listStyle: "sealed" | "rounds";
  category: string;
}

function loadCached(): Partial<CachedSettings> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return JSON.parse(raw) as Partial<CachedSettings>;
  } catch { /* noop */ }
  return {};
}

function saveCached(s: CachedSettings) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(s)); } catch { /* noop */ }
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string, string])[];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">{label}</p>
      <div className={`grid gap-1.5 ${options.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {options.map(([v, title, hint]) => (
          <button
            key={v}
            onClick={() => onChange(v)}
            className={`rounded-xl border px-3 py-2 text-left transition ${
              value === v ? "border-amber-500 bg-amber-500/10" : "border-neutral-800 hover:border-neutral-700"
            }`}
          >
            <span className={`block text-sm font-bold ${value === v ? "text-amber-300" : "text-neutral-200"}`}>{title}</span>
            <span className="block text-[11px] leading-snug text-neutral-500">{hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * The one setup card for head-to-head: who's in (1v1 or a group), the pace
 * (async or live), and the player pool. Friends get a private link; Online
 * either drops you into an open game that fits or opens a public one.
 */
export default function CreateMatch({ audience }: { audience: "friends" | "online" }) {
  const router = useRouter();
  const { loading, user, signInWithGoogle } = useAuth();
  const [cached] = useState(loadCached);
  const [size, setSize] = useState<Size>(cached.size ?? "duel");
  const [groupSize, setGroupSize] = useState(cached.groupSize ?? 4);
  const [pace, setPace] = useState<Pace>(cached.pace ?? "async");
  const [listStyle, setListStyle] = useState<"sealed" | "rounds">(cached.listStyle ?? "rounds");
  const [category, setCategory] = useState<string>(cached.category ?? "random");
  // Host is not auto-added — they can take a seat in the lobby if they want
  const hostPlays = false;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Save settings whenever they change
  function updateAndCache<K extends keyof CachedSettings>(key: K, value: CachedSettings[K], setter: (v: CachedSettings[K]) => void) {
    setter(value);
    const next = { size, groupSize, pace, listStyle, category, [key]: value };
    saveCached(next);
  }

  if (loading) return null;
  if (!user) {
    return (
      <div className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/40 px-5 py-6 text-center">
        <p className="text-sm text-neutral-400">
          {audience === "online" ? "Sign in to play people online." : "Sign in to challenge your friends."}
        </p>
        <button
          onClick={() => void signInWithGoogle()}
          className="mt-3 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-amber-400"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const format = pace === "live" ? "live" : listStyle;
  const pool = category === "random" ? pickRandomPool() : category;

  async function run(kind: "create" | "quick") {
    setBusy(true);
    setError(null);
    saveCached({ size, groupSize, pace, listStyle, category });
    const visibility = audience === "online" ? "public" : "private";
    const chosen = pool;
    const result =
      size === "group"
        ? kind === "quick"
          ? await groupAction({ op: "quick", category: pool, size: groupSize, format })
          : await groupAction({ op: "create", category: chosen, size: groupSize, visibility, format, hostPlays })
        : kind === "quick"
          ? await matchAction({ op: "quick", category: pool, format })
          : await matchAction({ op: "create", category: chosen, format, visibility });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(`/${size === "group" ? "group" : "match"}/${result.data.id as string}`);
  }

  const paceHints = [
    ["async", "Async", `A day per move, like Words with Friends. Great for group chats`],
    ["live", "Live", `${size === "group" ? "Everyone" : "Both"} on now; ${LIVE_BID_SECONDS}s shot clock per player`],
  ] as const;

  return (
    <div className="flex w-full flex-col gap-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 text-left">
      {audience === "friends" && (
        <Choice
          label="Who's playing"
          value={size}
          onChange={(v) => updateAndCache("size", v, setSize)}
          options={[
            ["duel", "1 vs 1", "You against one GM"],
            ["group", "Group", "3-8 GMs, playoff bracket"],
          ]}
        />
      )}

      {size === "group" && (
        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            How many GMs &middot; pool of {groupSize * 5}
          </p>
          <div className="flex gap-1.5">
            {[3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                onClick={() => updateAndCache("groupSize", n, setGroupSize)}
                className={`h-9 flex-1 rounded-lg border font-mono text-sm font-bold transition ${
                  groupSize === n ? "border-amber-500 bg-amber-500/10 text-amber-300" : "border-neutral-800 text-neutral-500 hover:text-neutral-300"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      <Choice label="Pace" value={pace} onChange={(v) => updateAndCache("pace", v, setPace)} options={paceHints} />

      {pace === "async" && (
        <Choice
          label="Bidding"
          value={listStyle}
          onChange={(v) => updateAndCache("listStyle", v, setListStyle)}
          options={[
            ["rounds", "Round by round", "One player at a time; each is a surprise"],
            ["sealed", "Sealed list", "Bid on the whole pool in one turn; see every player up front"],
          ]}
        />
      )}

      {/* Host always plays — no spectator mode */}

      <PoolPicker
        category={category}
        setCategory={(v) => updateAndCache("category", v, setCategory)}
        minPlayers={size === "group" ? groupSize * 5 : 0}
      />

      {audience === "online" ? (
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
      ) : (
        <button
          onClick={() => void run("create")}
          disabled={busy}
          className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create & get invite link"}
        </button>
      )}
      {audience === "online" && (
        <p className="-mt-2 text-center text-[11px] text-neutral-600">
          Quick match joins the oldest open game that fits, or opens one for you.
        </p>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

// --- Pool Picker ---
// Dropdown showing all unlocked+purchased pools grouped by category.

const POOL_GROUPS: { label: string; poolIds: string[] }[] = [
  { label: "Starter", poolIds: ["modern-day", "fan-favorites", "highlight-reel", "clutch", "trash-talkers", "athletic-freaks"] },
  { label: "Accolades", poolIds: ["all-stars", "hall-of-fame", "nba-75", "team-usa", "international", "retired-jerseys"] },
  { label: "Awards", poolIds: ["mvps", "all-nba", "all-defense", "roty", "dpoy", "scoring-champs"] },
  { label: "Rings", poolIds: ["champions", "no-rings", "dynasty", "three-peat", "finals-mvps", "six-plus-rings"] },
  { label: "By Era", poolIds: ["2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars", "1980s-stars", "1970s-stars", "1960s-stars", "pre-merger", "jordan-era", "spacing-era", "showtime-era", "physical-era"] },
  { label: "Team Legends", poolIds: ["lakers-legends", "celtics-legends", "bulls-legends", "warriors-legends", "knicks-legends", "heat-legends", "sixers-legends", "rockets-legends", "suns-legends", "mavs-legends", "spurs-legends", "bucks-legends"] },
  { label: "Positions", poolIds: ["pg-only", "sg-only", "sf-only", "pf-only", "c-only", "sixth-men", "guards-only", "wings", "big-men", "sharpshooters", "defenders", "versatile"] },
  { label: "Career Paths", poolIds: ["journeymen", "one-team", "second-rounders", "undrafted", "number-one-picks", "second-act"] },
  { label: "Jersey Numbers", poolIds: ["jersey-0", "jersey-1", "jersey-3", "jersey-5", "jersey-7", "jersey-11", "jersey-13", "jersey-21", "jersey-23", "jersey-24", "jersey-33", "jersey-34"] },
  { label: "Analyst Lists", poolIds: ["nick-wright-50", "simmons-pyramid", "espn-100", "ringer-top-40", "backpicks-goat", "hoopshype-25", "slam-75", "cbs-50", "athletic-75", "br-50", "fox-50", "statmuse-40"] },
  { label: "Rivalries", poolIds: ["lakers-vs-celtics", "bulls-vs-pistons", "heat-vs-knicks", "warriors-vs-cavaliers", "spurs-vs-lakers", "celtics-vs-sixers"] },
  { label: "Movies", poolIds: ["space-jam", "space-jam-2", "uncle-drew", "like-mike", "hustle", "blue-chips"] },
  { label: "Entertainment", poolIds: ["the-analysts", "sneaker-icons", "players-who-rap"] },
  { label: "Showcase", poolIds: ["dunk-contest", "2k-covers"] },
  { label: "Family", poolIds: ["nba-brothers", "nba-dads-and-sons"] },
  { label: "Fun", poolIds: ["left-handed", "under-six-feet", "one-and-done"] },
  { label: "Fictional", poolIds: ["fictional-legends", "rappers"] },
  { label: "Ultimate", poolIds: ["fifty-forty-ninety", "two-way", "floor-raisers", "goat-debate", "all-decades", "legends"] },
];

function PoolPicker({ category, setCategory, minPlayers = 0 }: {
  category: string;
  setCategory: (c: string) => void;
  /** Hide pools with fewer players than this (for group drafts). */
  minPlayers?: number;
}) {
  const { wins } = useWins();
  const { purchasedPools, unlockedPools } = useCoins();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const searchLower = search.toLowerCase().trim();

  // Build list of playable pools
  const playable = POOL_CONDITIONS
    .filter((c) => isPoolUnlocked(c.poolId, wins, purchasedPools, unlockedPools))
    .map((c) => c.poolId);
  const playableSet = new Set(playable);

  const selectedName = category === "random" ? "🎲 Random Pool" : poolDisplayInfo(category).name;

  function pick(id: string) {
    setCategory(id);
    setOpen(false);
    setSearch("");
  }

  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">Player pool</p>
      <button
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
          open ? "border-amber-500 bg-amber-500/5 text-amber-300" : "border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700"
        }`}
      >
        <span>{selectedName}</span>
        <span className="text-xs text-neutral-500">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="mt-2 rounded-xl border border-neutral-800 bg-neutral-900/80 p-3">
          {/* Random Pool — full width at top */}
          {!searchLower && (
            <button
              onClick={() => pick("random")}
              className={`mb-3 flex w-full flex-col items-center rounded-xl border px-4 py-3 text-center transition ${
                category === "random"
                  ? "border-amber-500 bg-amber-500/10"
                  : "border-amber-500/30 bg-amber-500/5 hover:border-amber-500 hover:bg-amber-500/10"
              }`}
            >
              <span className="text-sm font-bold text-amber-400">🎲 Random Pool</span>
              <span className="text-[10px] text-neutral-500">Random pool from your unlocked collection</span>
            </button>
          )}

          {/* Search */}
          <input
            type="text"
            placeholder="Search pools..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-2 w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-amber-500/50"
            autoFocus
          />

          {/* Grouped pool chips */}
          {POOL_GROUPS.map((group) => {
            const available = group.poolIds.filter((id) => {
              if (!playableSet.has(id)) return false;
              if (minPlayers > 0 && poolSize(id) < minPlayers) return false;
              if (!searchLower) return true;
              return poolDisplayInfo(id).name.toLowerCase().includes(searchLower) || id.includes(searchLower);
            });
            if (available.length === 0) return null;
            return (
              <div key={group.label} className="mb-2">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-neutral-600">{group.label}</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {available.map((id) => (
                    <button
                      key={id}
                      onClick={() => pick(id)}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition text-center truncate ${
                        category === id ? "border-amber-500 bg-amber-500/10 text-amber-300" : "border-neutral-700 text-neutral-400 hover:text-neutral-200"
                      }`}
                    >
                      {poolDisplayInfo(id).name}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
