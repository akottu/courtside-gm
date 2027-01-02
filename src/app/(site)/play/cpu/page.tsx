"use client";

import { postAsUser } from "@/data/getAccessToken";
import Icon from "@/components/ui/Icon";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Leaderboard from "@/components/progression/Leaderboard";
import { btnPrimary, card, PageHeader, PageMain, playCard, SectionLabel } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useCoins } from "@/hooks/useCoins";
import { useWins } from "@/hooks/useWins";
import { supabase } from "@/data/supabase";
import {
  poolDisplayInfo,
  isPoolTierUnlocked,
  isPoolUnlocked,
  getPoolCost,
  getPoolCondition,
  POOL_CONDITIONS,
} from "@/domain/progression/poolUnlocks";
import { isValidPoolId, poolHasPlayer, poolSize, searchText } from "@/domain/players/pools";
import PoolPlayersSheet from "@/components/draft/PoolPlayersSheet";
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { usePoolUnlockSync } from "@/hooks/usePoolUnlockSync";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { CPU_TIER_COLORS, type CpuDifficulty } from "@/domain/cpu/cpu";
import { CPU_START_RATINGS } from "@/domain/pvp/rating";
import { useCpuRatings } from "@/hooks/useCpuRatings";
import { viablePools } from "@/domain/players/randomPool";
import { setupHref } from "@/data/lastSetup";
import { GAME_MODES } from "@/domain/modes/modes";
import { modeInfo } from "@/components/home/modeInfo";
import { DEFAULT_POOL } from "@/domain/types";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";
import ModeName from "@/components/kit/ModeName";

const CPU_DIFF_KEY = "cgm-cpu-difficulty";
const CPU_RANDOM_KEY = "cgm-cpu-random";
const CPU_MODE_KEY = "cgm-cpu-mode";

/** The modes a pool can be played in against one CPU, with the line under the picker. */
const CPU_MODES: { id: string; tagline: string }[] = [
  ...GAME_MODES.filter((m) => m.available).map((m) => ({
    id: m.id as string,
    tagline: m.id === "standard" ? "5 slots · $25 each · best-of-7" : m.tagline,
  })),
];
type CpuModeId = (typeof CPU_MODES)[number]["id"];

/** Runs pick their own pools and CPUs, so they open straight away. */
const RUNS = [
  { id: "gauntlet", href: "/gauntlet", tagline: "A tougher CPU every round" },
  { id: "playoff-run", href: "/playoff-run", tagline: "16 GMs, one pool, then a bracket" },
  { id: "cinderella", href: "/cinderella", tagline: "The 16 seed in a 64-team bracket, one game a round" },
  { id: "survivor", href: "/survivor", tagline: "One draft; your best retires after every win" },
  { id: "cut", href: "/the-cut", tagline: "You and 7 CPU GMs · the lowest score is cut each round" },
];

const CPU_TIERS: { value: CpuDifficulty; label: string; full: string; color: string; desc: string }[] = [
  // color: the ladder bar
  {
    value: "rookie",
    label: "Rookie",
    full: "Rookie",
    color: CPU_TIER_COLORS["rookie"],
    desc: "A beginner: misjudges players and spends too much on whoever comes up first.",
  },
  {
    value: "pro",
    label: "Pro",
    full: "Pro",
    color: CPU_TIER_COLORS["pro"],
    desc: "Knows the basics, but its reads are loose and its bids wander.",
  },
  {
    value: "starter",
    label: "Starter",
    full: "Starter",
    color: CPU_TIER_COLORS["starter"],
    desc: "A fair opponent: sensible prices, and it starts thinking ahead.",
  },
  {
    value: "all-star",
    label: "All-Star",
    full: "All-Star",
    color: CPU_TIER_COLORS["all-star"],
    desc: "Guesses what you'll bid and plays the rest of the draft out before it bids.",
  },
  {
    value: "superstar",
    label: "All-NBA",
    full: "All-NBA",
    color: CPU_TIER_COLORS["superstar"],
    desc: "Sharp reads on every player, and it rarely wastes money.",
  },
  {
    value: "hall-of-fame",
    label: "HOF",
    full: "Hall of Fame",
    color: CPU_TIER_COLORS["hall-of-fame"],
    desc: "Plays the draft out many ways before every bid.",
  },
  {
    value: "legend",
    label: "Legend",
    full: "Legend",
    color: CPU_TIER_COLORS["legend"],
    desc: "As sharp as the CPU gets: sees every player as he is and plans each bid to the end.",
  },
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
  try {
    localStorage.setItem(CPU_DIFF_KEY, d);
  } catch {}
}

const POOL_CATEGORIES = POOL_GROUPS;

function LockIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className ?? "h-4 w-4"}>
      <path
        fillRule="evenodd"
        d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
        clipRule="evenodd"
      />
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
        <button
          onClick={() => setShowPlayers(true)}
          className="block h-full w-full text-left"
          aria-label={`See who unlocks ${poolDisplayInfo(props.poolId).name}`}
        >
          <PoolCardBody {...props} />
        </button>
      ) : (
        <PoolCardBody {...props} />
      )}
      <button
        onClick={() => setShowPlayers(true)}
        aria-label={`Players in ${poolDisplayInfo(props.poolId).name}`}
        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition hover:bg-neutral-800 hover:text-brand-400"
      >
        <Icon name="info" />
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
  hrefFor,
  fullWidth,
  onPurchase,
  tooSmallFor,
}: {
  poolId: string;
  wins: number;
  coins: number;
  purchasedPools: string[];
  unlockedPools: string[];
  /** Where tapping a pool goes: the chosen mode, this pool, the chosen CPU. */
  hrefFor: (poolId: string) => string;
  fullWidth?: boolean;
  onPurchase?: (poolId: string, cost: number) => void;
  /** The chosen mode needs more players than this pool has: shown, not playable. */
  tooSmallFor?: string | null;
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
      <div
        className={`flex min-h-[76px] flex-col gap-1.5 rounded-[18px] border border-neutral-900 bg-surface-sunken p-3.5 pr-10 ${fw}`}
      >
        <PoolLabel id={poolId} name={info.name} className="text-[15px] font-bold text-neutral-400" />
        <span className="flex items-center gap-1.5 text-xs text-neutral-400">
          <LockIcon className="h-3 w-3 shrink-0" />
          {cond?.description && <span>{cond.description}</span>}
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
        className={`flex min-h-[76px] flex-col items-start gap-1.5 rounded-[18px] border border-dashed p-3.5 pr-10 text-left transition ${
          canAfford
            ? "cursor-pointer border-brand-700 bg-[#140f05] hover:border-brand-500"
            : "cursor-not-allowed border-neutral-800 bg-surface-sunken"
        } ${fw}`}
      >
        <PoolLabel
          id={poolId}
          name={info.name}
          className={`text-[15px] font-bold ${canAfford ? "text-white" : "text-neutral-400"}`}
        />
        <span
          className={`flex items-center gap-1.5 text-xs font-bold ${canAfford ? "text-brand-400" : "text-neutral-400"}`}
        >
          <Icon name="toll" /> {canAfford ? "Unlock for " : ""}
          <span className="font-coins">{cost.toLocaleString()}</span>
          {canAfford ? "" : " to unlock"}
        </span>
      </button>
    );
  }

  // Owned, but too few players for the chosen mode.
  if (tooSmallFor) {
    return (
      <div
        className={`flex min-h-[76px] flex-col gap-1.5 rounded-[18px] border border-neutral-900 bg-surface-sunken p-3.5 pr-10 ${fw}`}
      >
        <PoolLabel id={poolId} name={info.name} className="text-[15px] font-bold text-neutral-400" />
        <span className="text-xs text-neutral-500">
          {poolSize(poolId)} players · too few for {tooSmallFor}
        </span>
      </div>
    );
  }

  // Purchased — playable
  return (
    <Link
      href={hrefFor(poolId)}
      className={`group flex min-h-[76px] flex-col gap-1.5 rounded-[18px] border border-neutral-800 bg-surface p-3.5 pr-10 transition hover:border-brand-500 ${fw}`}
    >
      <PoolLabel
        id={poolId}
        name={info.name}
        className={`text-[15px] font-bold text-white group-hover:text-brand-300 ${fullWidth ? "text-base" : ""}`}
      />
      <span className="text-xs text-neutral-400">
        {fullWidth && info.description ? info.description : `${poolSize(poolId)} players`}
      </span>
    </Link>
  );
}

const POOL_GROUP_KEY = "cgm-pool-group";

export default function CpuPage() {
  const router = useRouter();
  usePoolUnlockSync(); // Retroactively unlock pools from past wins
  const [cpuDiff, setCpuDiff] = useState<CpuDifficulty>("starter");
  const [group, setGroup] = useState<string>(POOL_CATEGORIES[0].label);
  function pickGroup(label: string) {
    setGroup(label);
    try {
      localStorage.setItem(POOL_GROUP_KEY, label);
    } catch {}
  }
  const [search, setSearch] = useState("");
  const [lastPlayed, setLastPlayed] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const { user } = useAuth();
  const { wins } = useWins();
  const { coins, purchasedPools, unlockedPools, refresh: refreshCoins } = useCoins();
  const [mode, setMode] = useState<CpuModeId>("standard");
  useEffect(() => {
    try {
      const m = localStorage.getItem(CPU_MODE_KEY);
      if (m && CPU_MODES.some((c) => c.id === m)) setMode(m as CpuModeId);
    } catch {
      /* storage unavailable */
    }
  }, []);
  const pickMode = (m: CpuModeId) => {
    setMode(m);
    try {
      localStorage.setItem(CPU_MODE_KEY, m);
    } catch {
      /* storage unavailable */
    }
  };
  // A first pool to suggest: All-Stars once it's open to you, else Modern Day.
  const starterPool = isPoolUnlocked("all-stars", wins, purchasedPools, unlockedPools) ? "all-stars" : DEFAULT_POOL;
  // "Random" picks a level when you start, a different one each game.
  const [randomLevel, setRandomLevel] = useState(false);
  useEffect(() => {
    try {
      setRandomLevel(localStorage.getItem(CPU_RANDOM_KEY) === "1");
    } catch {}
  }, []);
  const chooseRandom = (on: boolean) => {
    setRandomLevel(on);
    try {
      localStorage.setItem(CPU_RANDOM_KEY, on ? "1" : "0");
    } catch {}
  };
  const levelForGame = (): CpuDifficulty =>
    randomLevel ? CPU_TIERS[Math.floor(Math.random() * CPU_TIERS.length)].value : cpuDiff;
  const hrefFor = (poolId: string) => setupHref({ mode, category: poolId, difficulty: levelForGame() });
  /** The chosen mode's name when this pool is too small for it (src/domain/modes/poolNeeds). */
  //  Only the modes that need more than the usual ten are checked here.
  const tooSmallFor = (poolId: string) =>
    poolPlayersNeeded(mode) > 10 && poolSize(poolId) < poolPlayersNeeded(mode)
      ? (modeInfo(mode)?.name ?? "this mode")
      : null;

  // Load saved difficulty on mount
  useEffect(() => {
    setCpuDiff(getSavedDifficulty());
    try {
      const g = localStorage.getItem(POOL_GROUP_KEY);
      if (g && POOL_CATEGORIES.some((c) => c.label === g)) setGroup(g);
    } catch {}
  }, []);

  async function handlePurchase(poolId: string) {
    if (!supabase || !user || purchasing) return;
    setPurchasing(true);
    setPurchaseError(null);
    const res = await postAsUser("/api/purchase", { kind: "pool", id: poolId });
    // Either way the balance may have moved (a refusal means it was spent elsewhere).
    refreshCoins();
    if (!res.ok) setPurchaseError(res.error);
    setPurchasing(false);
  }

  // Get today's daily theme
  const daily = useMemo(() => {
    try {
      return dailyTheme();
    } catch {
      return null;
    }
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
      .limit(25)
      .then(({ data }) => {
        if (cancelled || !data) return;
        // Your most recent real pool: the daily has its own card, and
        // challenge and daily themes aren't pools you can pick.
        const cat = data.map((g) => g.category as string).find((c) => c && c !== daily?.theme.id && isValidPoolId(c));
        if (cat) setLastPlayed(cat);
      });
    return () => {
      cancelled = true;
    };
  }, [user, daily?.theme.id]);

  // Search filtering
  const searchLower = searchText(search);
  const filteredCategories = useMemo(() => {
    if (!searchLower) return POOL_CATEGORIES;
    return POOL_CATEGORIES.map((cat) => ({
      ...cat,
      pools: cat.pools.filter((poolId) => {
        const info = poolDisplayInfo(poolId);
        return (
          searchText(info.name).includes(searchLower) ||
          (info.description !== undefined && searchText(info.description).includes(searchLower)) ||
          poolId.includes(searchLower) ||
          poolHasPlayer(poolId, searchLower)
        );
      }),
    })).filter((cat) => cat.pools.length > 0);
  }, [searchLower]);

  const isSearching = searchLower.length > 0;

  const unlockedCount = POOL_CONDITIONS.filter((c) =>
    isPoolUnlocked(c.poolId, wins, purchasedPools, unlockedPools),
  ).length;
  const shownGroups = isSearching ? filteredCategories : POOL_CATEGORIES.filter((g) => g.label === group);
  const sel = Math.max(
    0,
    CPU_TIERS.findIndex((t) => t.value === cpuDiff),
  );
  const tier = CPU_TIERS[sel];
  const cpuRatings = useCpuRatings(mode);

  return (
    <PageMain>
      <PageHeader title="vs CPU" subtitle="Practice any time, in any mode. Tougher CPUs move your rating more." />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-col gap-6 lg:flex-[2.2]">
          <section aria-labelledby="mode-h" className={`${card} flex flex-col gap-3.5 p-4 sm:p-5`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <SectionLabel id="mode-h">Mode</SectionLabel>
              <p className="text-sm text-neutral-300">{CPU_MODES.find((m) => m.id === mode)?.tagline}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" role="radiogroup" aria-label="Mode">
              {CPU_MODES.map((m) => {
                const info = modeInfo(m.id);
                const on = m.id === mode;
                return (
                  <button
                    key={m.id}
                    role="radio"
                    aria-checked={on}
                    onClick={() => pickMode(m.id)}
                    className={`inline-flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-3.5 text-left text-sm font-semibold transition ${
                      on
                        ? "bg-brand-selected text-white"
                        : "border-neutral-800 text-neutral-300 hover:border-neutral-600"
                    }`}
                    style={on ? { borderColor: info.color } : undefined}
                  >
                    <Icon name={info.icon} className="shrink-0" style={{ color: info.color }} />{" "}
                    <span className="truncate">{info.name}</span>
                  </button>
                );
              })}
              {RUNS.map((r) => {
                const info = modeInfo(r.id);
                return (
                  <Link
                    key={r.id}
                    href={r.href}
                    title={r.tagline}
                    className="font-button inline-flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-dashed border-neutral-800 px-3.5 text-sm font-semibold text-neutral-300 transition hover:border-neutral-600"
                  >
                    <Icon name={info.icon} className="shrink-0" style={{ color: info.color }} />{" "}
                    <span className="truncate">{info.name}</span>
                    <Icon name="arrow_forward" className="text-neutral-500" />
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="cpu-h" className={`${card} flex flex-col gap-3.5 p-4 sm:p-5`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <SectionLabel id="cpu-h">CPU</SectionLabel>
              {randomLevel ? (
                <p className="text-sm text-neutral-300">
                  <span className="font-bold text-white">Random</span> · a different level every game, from Rookie to
                  Legend
                </p>
              ) : (
                <p className="text-sm text-neutral-300">
                  <span className="font-bold" style={{ color: tier.color }}>
                    {tier.full}
                  </span>
                  {cpuRatings[tier.value] !== undefined && (
                    <span className="font-num text-neutral-400"> · rated {cpuRatings[tier.value]}</span>
                  )}{" "}
                  · {tier.desc}
                </p>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:flex sm:gap-2" role="radiogroup" aria-label="CPU difficulty">
              {CPU_TIERS.map((t, i) => (
                <button
                  key={t.value}
                  role="radio"
                  aria-checked={!randomLevel && i === sel}
                  title={t.full}
                  onClick={() => {
                    setCpuDiff(t.value);
                    saveDifficulty(t.value);
                    chooseRandom(false);
                  }}
                  className={`flex min-h-[84px] min-w-0 flex-1 flex-col items-center justify-end gap-1.5 rounded-xl border px-1 py-2.5 transition ${
                    !randomLevel && i === sel
                      ? "bg-brand-selected"
                      : "border-neutral-800 bg-surface hover:border-neutral-600"
                  }`}
                  style={!randomLevel && i === sel ? { borderColor: t.color } : undefined}
                >
                  <span
                    className="w-[70%] rounded-md"
                    style={{
                      height: 10 + i * 6,
                      background: t.color,
                      opacity: randomLevel ? 0.6 : i <= sel ? 1 : 0.3,
                    }}
                  />
                  <span
                    className={`truncate text-3xs font-bold sm:text-xs ${!randomLevel && i === sel ? "text-white" : "text-neutral-400"}`}
                  >
                    {t.label}
                  </span>
                  <span className="font-num text-3xs text-neutral-500">
                    {cpuRatings[t.value] ?? CPU_START_RATINGS[t.value as keyof typeof CPU_START_RATINGS]}
                  </span>
                </button>
              ))}
              <button
                role="radio"
                aria-checked={randomLevel}
                title="A random level each game"
                onClick={() => chooseRandom(true)}
                className={`flex min-h-[84px] min-w-0 flex-1 flex-col items-center justify-end gap-1.5 rounded-xl border px-1 py-2.5 transition ${
                  randomLevel
                    ? "border-white bg-brand-selected"
                    : "border-neutral-800 bg-surface hover:border-neutral-600"
                }`}
              >
                <Icon name="casino" className={`text-2xl ${randomLevel ? "text-white" : "text-neutral-400"}`} />
                <span
                  className={`truncate text-3xs font-bold sm:text-xs ${randomLevel ? "text-white" : "text-neutral-400"}`}
                >
                  Random
                </span>
                <span className="font-num text-3xs text-neutral-500">?</span>
              </button>
            </div>
          </section>

          {!isSearching && (
            <section aria-labelledby="quick-h" className="flex flex-col gap-3">
              <SectionLabel id="quick-h">Quick pick</SectionLabel>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className={`${playCard} flex min-h-[132px] flex-col justify-between gap-3.5 p-4`}>
                  <ModeName size="xl" className="flex items-center gap-2.5 text-white">
                    <Icon name="casino" className="text-brand-400" /> Random pool
                  </ModeName>
                  <button
                    onClick={() => {
                      // Only pools you've unlocked (a locked one would bounce you straight back here).
                      const open = viablePools(poolPlayersNeeded(mode)).filter((id) =>
                        isPoolUnlocked(id, wins, purchasedPools, unlockedPools),
                      );
                      router.push(hrefFor(open[Math.floor(Math.random() * open.length)] ?? starterPool));
                    }}
                    className={btnPrimary}
                  >
                    <Icon name="play_arrow" /> Play
                  </button>
                </div>
                {daily && (
                  <Link
                    href={`/draft?daily=${daily.dateLabel}`}
                    className={`${card} flex min-h-[132px] flex-col justify-between gap-2 p-4 transition hover:border-brand-500`}
                  >
                    <SectionLabel as="p">Today&rsquo;s daily</SectionLabel>
                    <PoolLabel
                      id={daily.theme.id}
                      name={daily.theme.name}
                      className="text-lg font-extrabold text-white"
                    />
                    <span className="text-[13px] text-neutral-400">Same pool for everyone today</span>
                  </Link>
                )}
                {lastPlayed ? (
                  <Link
                    href={hrefFor(lastPlayed)}
                    className={`${card} flex min-h-[132px] flex-col justify-between gap-2 p-4 transition hover:border-brand-500`}
                  >
                    <SectionLabel as="p">Last played</SectionLabel>
                    <PoolLabel
                      id={lastPlayed}
                      name={poolDisplayInfo(lastPlayed).name}
                      className="text-lg font-extrabold text-white"
                    />
                    <span className="text-[13px] text-neutral-400">Play it again</span>
                  </Link>
                ) : (
                  <Link
                    href={hrefFor(starterPool)}
                    className={`${card} flex min-h-[132px] flex-col justify-between gap-2 p-4 transition hover:border-brand-500`}
                  >
                    <SectionLabel as="p">Good place to start</SectionLabel>
                    <PoolLabel
                      id={starterPool}
                      name={poolDisplayInfo(starterPool).name}
                      className="text-lg font-extrabold text-white"
                    />
                    <span className="text-[13px] text-neutral-400">
                      {starterPool === "all-stars" ? "Names everyone knows" : "Today\u2019s league"}
                    </span>
                  </Link>
                )}
              </div>
            </section>
          )}

          <section aria-labelledby="pools-h" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionLabel id="pools-h">
                All pools · {unlockedCount} of {POOL_CONDITIONS.length} unlocked
              </SectionLabel>
              <label className="flex min-h-11 flex-[0_1_300px] items-center gap-2 rounded-xl border border-neutral-800 bg-surface-sunken px-3.5 text-neutral-400 focus-within:border-brand-500/60">
                <Icon name="search" />
                <span className="sr-only">Search pools or players</span>
                <input
                  type="search"
                  placeholder="Search pools or players"
                  aria-label="Search pools or players"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-[16px] text-white placeholder-neutral-500 outline-none"
                />
              </label>
            </div>
            {!isSearching && (
              <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap" role="tablist" aria-label="Pool groups">
                {POOL_CATEGORIES.map((g) => (
                  <button
                    key={g.label}
                    role="tab"
                    aria-selected={g.label === group}
                    onClick={() => pickGroup(g.label)}
                    className={`min-h-10 whitespace-nowrap rounded-full border px-2 text-[13px] font-semibold transition sm:px-3.5 ${
                      g.label === group
                        ? "border-brand-500 bg-brand-selected text-brand-400"
                        : "border-neutral-800 text-neutral-300 hover:border-neutral-600"
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            )}
            {purchaseError && (
              <p role="alert" className="text-sm text-red-400">
                {purchaseError}
              </p>
            )}
            {shownGroups.map((cat) => (
              <div key={cat.label} className="flex flex-col gap-2">
                {isSearching && <p className="text-xs font-semibold text-neutral-400">{cat.label}</p>}
                <div className="grid gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
                  {cat.pools.map((poolId) => (
                    <PoolCard
                      key={poolId}
                      poolId={poolId}
                      wins={wins}
                      coins={coins}
                      purchasedPools={purchasedPools}
                      unlockedPools={unlockedPools}
                      hrefFor={hrefFor}
                      tooSmallFor={tooSmallFor(poolId)}
                      onPurchase={handlePurchase}
                    />
                  ))}
                </div>
              </div>
            ))}
            {isSearching && filteredCategories.length === 0 && (
              <p className="text-sm text-neutral-400">No pools match &ldquo;{search}&rdquo;</p>
            )}
            <p className="text-xs text-neutral-500">
              Tap <Icon name="info" /> on a pool to see who&apos;s in it, or{" "}
              <Link href="/pools" className="font-semibold text-neutral-300 underline hover:text-brand-400">
                browse every pool&apos;s players
              </Link>
              .
            </p>
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-20 lg:flex-1">
          <Leaderboard />
        </aside>
      </div>
    </PageMain>
  );
}
