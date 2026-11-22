"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Leaderboard from "@/components/Leaderboard";
import PageHeading from "@/components/play/PageHeading";
import SiteHeader from "@/components/SiteHeader";
import { useAuth } from "@/lib/AuthContext";
import { useCoins } from "@/lib/useCoins";
import { useWins } from "@/lib/useWins";
import { supabase } from "@/lib/supabase";
import { poolDisplayInfo, isPoolTierUnlocked, getPoolCost, getPoolCondition } from "@/lib/poolUnlocks";
import PoolPlayersSheet from "@/components/PoolPlayersSheet";
import { usePoolUnlockSync } from "@/lib/usePoolUnlockSync";
import { dailyTheme } from "@/lib/dailyThemes";
import type { CpuDifficulty } from "@/lib/cpu";
import { pickRandomPool } from "@/lib/randomPool";

const CPU_DIFF_KEY = "cgm-cpu-difficulty";

const CPU_TIERS: { value: CpuDifficulty; label: string; full: string; mult: string; color: string; desc: string }[] = [
  { value: "rookie",       label: "Rookie",    full: "Rookie",       mult: "0.25×", color: "bg-green-500",  desc: "Genuinely bad at drafting: overpays for role players and lets stars slip." },
  { value: "pro",          label: "Pro",       full: "Pro",          mult: "0.5×",  color: "bg-green-400",  desc: "Loose and cheap. Underbids, with only basic awareness." },
  { value: "starter",      label: "Starter",   full: "Starter",      mult: "1×",    color: "bg-amber-500",  desc: "The standard opponent. Fair prices, no tricks." },
  { value: "all-star",     label: "All-Star",  full: "All-Star",     mult: "1.5×",  color: "bg-amber-400",  desc: "Reads the pool and starts counter-bidding on the best players." },
  { value: "superstar",    label: "Superstar", full: "Superstar",    mult: "2×",    color: "bg-red-500",    desc: "Passes strategically and bullies your budget." },
  { value: "hall-of-fame", label: "HOF",       full: "Hall of Fame", mult: "3×",    color: "bg-red-600",    desc: "Tight counter-bids, and hunts teammate chemistry." },
  { value: "legend",       label: "Legend",    full: "Legend",       mult: "4×",    color: "bg-purple-500", desc: "Near-perfect. Reads your budget and bids just past it." },
];

const VALID_DIFFS = new Set(CPU_TIERS.map((t) => t.value));

function getSavedDifficulty(): CpuDifficulty {
  try {
    const val = localStorage.getItem(CPU_DIFF_KEY);
    if (val && VALID_DIFFS.has(val as CpuDifficulty)) return val as CpuDifficulty;
  } catch {}
  return "starter";
}

function saveDifficulty(d: CpuDifficulty) {
  try { localStorage.setItem(CPU_DIFF_KEY, d); } catch {}
}

/** Pool categories grouped by TYPE. Each has a multiple of 6 for clean grids. */
const POOL_CATEGORIES: { label: string; pools: string[] }[] = [
  {
    label: "Starter",
    pools: ["modern-day", "fan-favorites", "highlight-reel", "clutch", "trash-talkers", "athletic-freaks"],
  },
  {
    label: "Accolades",
    pools: ["all-stars", "hall-of-fame", "nba-75", "team-usa", "international", "retired-jerseys"],
  },
  {
    label: "Awards",
    pools: ["mvps", "all-nba", "all-defense", "roty", "dpoy", "scoring-champs"],
  },
  {
    label: "Rings",
    pools: ["champions", "no-rings", "dynasty", "three-peat", "finals-mvps", "six-plus-rings"],
  },
  {
    label: "By Era",
    pools: [
      "2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars", "1980s-stars", "1970s-stars",
      "1960s-stars", "pre-merger", "jordan-era", "spacing-era", "showtime-era", "physical-era",
    ],
  },
  {
    label: "Team Legends",
    pools: [
      "lakers-legends", "celtics-legends", "bulls-legends",
      "warriors-legends", "knicks-legends", "heat-legends",
      "sixers-legends", "rockets-legends", "suns-legends",
      "mavs-legends", "spurs-legends", "bucks-legends",
    ],
  },
  {
    label: "Positions",
    pools: [
      "pg-only", "sg-only", "sf-only", "pf-only", "c-only",
      "sixth-men", "guards-only", "wings", "big-men",
      "sharpshooters", "defenders", "versatile",
    ],
  },
  {
    label: "Career Paths",
    pools: ["journeymen", "one-team", "second-rounders", "undrafted", "number-one-picks", "second-act"],
  },
  {
    label: "Jersey Numbers",
    pools: [
      "jersey-0", "jersey-1", "jersey-3", "jersey-5",
      "jersey-7", "jersey-11", "jersey-13", "jersey-21",
      "jersey-23", "jersey-24", "jersey-33", "jersey-34",
    ],
  },
  {
    label: "Analyst Lists",
    pools: [
      "nick-wright-50", "simmons-pyramid", "espn-100", "ringer-top-40",
      "backpicks-goat", "hoopshype-25", "slam-75", "cbs-50",
      "athletic-75", "br-50", "fox-50", "statmuse-40",
    ],
  },
  {
    label: "Rivalries",
    pools: ["lakers-vs-celtics", "bulls-vs-pistons", "heat-vs-knicks", "warriors-vs-cavaliers", "spurs-vs-lakers", "celtics-vs-sixers"],
  },
  {
    label: "Movies",
    pools: ["space-jam", "space-jam-2", "uncle-drew", "like-mike", "hustle", "blue-chips"],
  },
  {
    label: "Entertainment",
    pools: ["the-analysts", "sneaker-icons", "players-who-rap"],
  },
  {
    label: "Showcase",
    pools: ["dunk-contest", "2k-covers"],
  },
  {
    label: "Family",
    pools: ["nba-brothers", "nba-dads-and-sons"],
  },
  {
    label: "Fun",
    pools: ["left-handed", "under-six-feet", "one-and-done"],
  },
  {
    label: "Fictional",
    pools: ["fictional-legends", "rappers"],
  },
  {
    label: "Ultimate",
    pools: ["fifty-forty-ninety", "two-way", "floor-raisers", "goat-debate", "all-decades", "legends"],
  },
];

function LockIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className ?? "h-4 w-4"}>
      <path fillRule="evenodd" d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z" clipRule="evenodd" />
    </svg>
  );
}

/**
 * A pool tile plus its ⓘ button, which opens the pool's player list. Tapping
 * a locked tile opens the list too, with what it takes to unlock.
 */
function PoolCard(props: Parameters<typeof PoolCardBody>[0]) {
  const [showPlayers, setShowPlayers] = useState(false);
  const locked = !isPoolTierUnlocked(props.poolId, props.wins, props.unlockedPools);
  const fw = props.fullWidth ? "col-span-2 sm:col-span-3" : "";
  return (
    <div className={`relative ${fw}`}>
      {locked ? (
        <button onClick={() => setShowPlayers(true)} className="block h-full w-full text-left" aria-label={`See who unlocks ${poolDisplayInfo(props.poolId).name}`}>
          <PoolCardBody {...props} />
        </button>
      ) : (
        <PoolCardBody {...props} />
      )}
      <button
        onClick={() => setShowPlayers(true)}
        aria-label={`Players in ${poolDisplayInfo(props.poolId).name}`}
        className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-neutral-500 transition hover:bg-neutral-800 hover:text-amber-400"
      >
        ⓘ
      </button>
      {showPlayers && <PoolPlayersSheet poolId={props.poolId} locked={locked} onClose={() => setShowPlayers(false)} />}
    </div>
  );
}

function PoolCardBody({
  poolId,
  wins,
  coins,
  purchasedPools,
  unlockedPools,
  diffParam,
  fullWidth,
  onPurchase,
}: {
  poolId: string;
  wins: number;
  coins: number;
  purchasedPools: string[];
  unlockedPools: string[];
  diffParam: string;
  fullWidth?: boolean;
  onPurchase?: (poolId: string, cost: number) => void;
}) {
  const info = poolDisplayInfo(poolId);
  const cond = getPoolCondition(poolId);
  const tierUnlocked = isPoolTierUnlocked(poolId, wins, unlockedPools);
  const cost = getPoolCost(poolId);
  const purchased = cost === 0 || purchasedPools.includes(poolId);
  const canAfford = coins >= cost;
  const fw = "h-full w-full";

  // Tier locked — show condition
  if (!tierUnlocked) {
    return (
      <div className={`flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900/30 px-3 py-3.5 text-center opacity-40 ${fw}`}>
        <span className="text-sm font-bold text-neutral-500">{info.name}</span>
        <span className="mt-1 flex items-center gap-1 text-[10px] text-neutral-600">
          <LockIcon className="h-3 w-3" />
          {cond?.description && <span className="ml-0.5">{cond.description}</span>}
        </span>
      </div>
    );
  }

  // Tier unlocked but not purchased — show buy button
  if (!purchased) {
    return (
      <button
        onClick={() => canAfford && onPurchase?.(poolId, cost)}
        disabled={!canAfford}
        className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3.5 text-center transition ${
          canAfford
            ? "border-amber-500/30 bg-amber-500/5 hover:border-amber-500 hover:bg-amber-500/10 cursor-pointer"
            : "border-neutral-800 bg-neutral-900/30 opacity-50 cursor-not-allowed"
        } ${fw}`}
      >
        <span className={`text-sm font-bold ${canAfford ? "text-neutral-300" : "text-neutral-500"}`}>{info.name}</span>
        <span className={`mt-1 flex items-center gap-1 text-[10px] font-bold ${canAfford ? "text-amber-400" : "text-neutral-600"}`}>
          🪙 {cost.toLocaleString()}
        </span>
      </button>
    );
  }

  // Purchased — playable
  return (
    <Link
      href={`/draft?category=${poolId}${diffParam}`}
      className={`group flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900 ${fw}`}
    >
      <span className={`text-sm font-bold text-white group-hover:text-amber-400 ${fullWidth ? "text-base" : ""}`}>{info.name}</span>
      {fullWidth && info.description && (
        <span className="mt-0.5 text-[11px] text-neutral-500">{info.description}</span>
      )}
    </Link>
  );
}

const POOL_GROUPS_CACHE_KEY = "cgm-pool-groups-open";

function loadOpenGroups(): Set<string> {
  try {
    const raw = localStorage.getItem(POOL_GROUPS_CACHE_KEY);
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch { /* noop */ }
  return new Set();
}

function saveOpenGroups(open: Set<string>) {
  try { const arr: string[] = []; open.forEach((v) => arr.push(v)); localStorage.setItem(POOL_GROUPS_CACHE_KEY, JSON.stringify(arr)); } catch { /* noop */ }
}

function CollapsibleGroup({ label, count, forceOpen = false, children }: {
  label: string;
  count: number;
  /** Force open during search — ignores cache */
  forceOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(() => {
    if (forceOpen) return true;
    return loadOpenGroups().has(label);
  });
  // Force open during search
  useEffect(() => { if (forceOpen) setOpen(true); }, [forceOpen]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (!forceOpen) {
      const groups = loadOpenGroups();
      if (next) groups.add(label);
      else groups.delete(label);
      saveOpenGroups(groups);
    }
  }

  return (
    <div className="w-full">
      <button
        onClick={toggle}
        className="mb-2 flex w-full items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-neutral-500 transition hover:text-neutral-300"
      >
        {label}
        <span className="rounded-full bg-neutral-800 px-1.5 py-0.5 text-[9px] font-bold text-neutral-600">{count}</span>
        <span className="text-[10px]">{open ? "▲" : "▼"}</span>
      </button>
      {open && children}
    </div>
  );
}

export default function CpuPage() {
  usePoolUnlockSync(); // Retroactively unlock pools from past wins
  const [cpuDiff, setCpuDiff] = useState<CpuDifficulty>("starter");
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState("");
  const [lastPlayed, setLastPlayed] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const { user } = useAuth();
  const { wins } = useWins();
  const { coins, purchasedPools, unlockedPools, refresh: refreshCoins } = useCoins();
  const diffParam = cpuDiff !== "starter" ? `&diff=${cpuDiff}` : "";

  // Load saved difficulty on mount
  useEffect(() => { setCpuDiff(getSavedDifficulty()); }, []);

  async function handlePurchase(poolId: string, cost: number) {
    if (!supabase || !user || purchasing) return;
    setPurchasing(true);
    const { data } = await supabase.rpc("purchase_pool", { pool_id: poolId, cost });
    if (data) {
      refreshCoins();
    }
    setPurchasing(false);
  }

  // Get today's daily theme
  const daily = useMemo(() => {
    try { return dailyTheme(); } catch { return null; }
  }, []);

  // Fetch user's most recently played pool
  useEffect(() => {
    if (!user || !supabase) return;
    let cancelled = false;
    void supabase
      .from("games")
      .select("category")
      .eq("user_id", user.id)
      .order("played_at", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (!cancelled && data?.[0]) {
          const cat = data[0].category as string;
          // Don't show if it's modern-day (already at top) or today's daily
          if (cat !== "modern-day" && cat !== daily?.theme.id) {
            setLastPlayed(cat);
          }
        }
      });
    return () => { cancelled = true; };
  }, [user, daily?.theme.id]);

  // Search filtering
  const searchLower = search.toLowerCase().trim();
  const filteredCategories = useMemo(() => {
    if (!searchLower) return POOL_CATEGORIES;
    return POOL_CATEGORIES.map((cat) => ({
      ...cat,
      pools: cat.pools.filter((poolId) => {
        const info = poolDisplayInfo(poolId);
        return (
          info.name.toLowerCase().includes(searchLower) ||
          (info.description?.toLowerCase().includes(searchLower) ?? false) ||
          poolId.includes(searchLower)
        );
      }),
    })).filter((cat) => cat.pools.length > 0);
  }, [searchLower]);

  const isSearching = searchLower.length > 0;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10">
        <PageHeading title="vs CPU" subtitle="Pick a player pool and start bidding." />

        {/* CPU difficulty: a ladder of 7 tiers, filled up to the one picked */}
        {(() => {
          const sel = Math.max(0, CPU_TIERS.findIndex((t) => t.value === cpuDiff));
          const tier = CPU_TIERS[sel];
          return (
            <div className="w-full max-w-md">
              <p className="mb-2 text-center text-[11px] font-bold uppercase tracking-widest text-neutral-500">CPU difficulty</p>
              <div className="grid grid-cols-7 items-end gap-1.5" role="radiogroup" aria-label="CPU difficulty">
                {CPU_TIERS.map((t, i) => (
                  <button
                    key={t.value}
                    role="radio"
                    aria-checked={i === sel}
                    title={`${t.full} · ${t.mult} coins`}
                    onClick={() => {
                      setCpuDiff(t.value);
                      saveDifficulty(t.value);
                    }}
                    className="group flex min-w-0 flex-col items-center gap-1.5"
                  >
                    <span
                      className={`w-full rounded-md transition-all ${
                        i <= sel ? t.color : "bg-neutral-800 group-hover:bg-neutral-700"
                      } ${i === sel ? "ring-2 ring-white/60 ring-offset-2 ring-offset-[#0a0a0a]" : i < sel ? "opacity-60" : ""}`}
                      style={{ height: 10 + i * 5 }}
                    />
                    <span
                      className={`whitespace-nowrap text-[9px] font-semibold sm:text-[11px] ${
                        i === sel ? "text-white" : "text-neutral-500 group-hover:text-neutral-300"
                      }`}
                    >
                      {t.label}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-3 text-center text-sm">
                <span className="font-bold text-white">{tier.full}</span>
                <span className="ml-1.5 font-semibold text-amber-400">{tier.mult} coins</span>
              </p>
              <p className="mt-0.5 text-center text-xs text-neutral-500">{tier.desc}</p>
            </div>
          );
        })()}

        {/* Quick picks — always visible */}
        {!isSearching && (
          <div className="grid w-full grid-cols-2 gap-2">
            {/* Random Pool — full width */}
            <button
              onClick={() => {
                const pool = pickRandomPool();
                window.location.href = `/draft?category=${pool}${diffParam}`;
              }}
              className="group col-span-2 flex flex-col items-center rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-4 text-center transition hover:border-amber-500 hover:bg-amber-500/10"
            >
              <span className="text-lg font-bold text-amber-400 group-hover:text-amber-300">🎲 Random Pool</span>
              <span className="text-[11px] text-neutral-500">Random pool from your unlocked collection</span>
            </button>

            {/* Daily Draft */}
            {daily && (
              <Link
                href={`/draft?daily=${daily.dateLabel}`}
                className="group flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900"
              >
                <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Daily</span>
                <span className="mt-0.5 text-sm font-bold text-white group-hover:text-amber-400">{daily.theme.name}</span>
              </Link>
            )}

            {/* Last played pool */}
            {lastPlayed ? (
              <Link
                href={`/draft?category=${lastPlayed}${diffParam}`}
                className="group flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900"
              >
                <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Recent</span>
                <span className="mt-0.5 text-sm font-bold text-white group-hover:text-amber-400">{poolDisplayInfo(lastPlayed).name}</span>
              </Link>
            ) : !daily ? null : (
              <PoolCard poolId="all-stars" wins={wins} coins={coins} purchasedPools={purchasedPools} unlockedPools={unlockedPools} diffParam={diffParam} onPurchase={handlePurchase} />
            )}
          </div>
        )}

        {/* Browse all pools toggle */}
        {!isSearching && (
          <button
            onClick={() => setShowAll(!showAll)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-sm font-semibold text-neutral-400 transition hover:border-neutral-700 hover:text-neutral-300"
          >
            {showAll ? "Hide pools" : "Browse all pools"}
            <span className="text-xs">{showAll ? "▲" : "▼"}</span>
          </button>
        )}

        {/* Full pool browser */}
        {(showAll || isSearching) && (
          <>
            <div className="relative w-full">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
              >
                <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd" />
              </svg>
              <input
                type="text"
                placeholder="Search pools..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 py-2.5 pl-9 pr-3 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-amber-500/50"
              />
            </div>

            {filteredCategories.map((cat) => (
              <CollapsibleGroup
                key={cat.label}
                label={cat.label}
                count={cat.pools.length}
                forceOpen={isSearching}
              >
                <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
                  {cat.pools.map((poolId) => (
                    <PoolCard key={poolId} poolId={poolId} wins={wins} coins={coins} purchasedPools={purchasedPools} unlockedPools={unlockedPools} diffParam={diffParam} onPurchase={handlePurchase} />
                  ))}
                </div>
              </CollapsibleGroup>
            ))}

            {isSearching && filteredCategories.length === 0 && (
              <p className="text-sm text-neutral-500">No pools match &ldquo;{search}&rdquo;</p>
            )}
          </>
        )}

        <Leaderboard />
      </main>
    </>
  );
}
