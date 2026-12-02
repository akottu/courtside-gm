"use client";

import Icon, { EmojiIcon, IconText } from "@/components/ui/Icon";
import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CpuLevelSlider from "./CpuLevelSlider";
import Avatar from "@/components/ui/Avatar";
import { useAuth } from "@/hooks/AuthContext";
import { supabase } from "@/data/supabase";
import { ALT_MODE_COLOR, STANDARD_MODE_COLOR } from "@/domain/modes/modes";
import { CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import {
  activeSince,
  hourlyCoins,
  hourlyPrizes,
  RATING_BOARD_RULE,
  RATING_PAY_FORMATS,
  ratingBoard,
  type RatingStanding,
} from "@/domain/progression/ratingPay";
import Coins from "@/components/ui/Coins";
import PrizeLine from "@/components/progression/PrizeLine";
import ModeUnlockActions from "@/components/modes/ModeUnlockActions";
import { useModeStatuses } from "@/hooks/useModeStatuses";
import { matchAction } from "@/hooks/matchClient";
import { groupAction } from "@/hooks/groupClient";
import { useCpuRatings } from "@/hooks/useCpuRatings";
import { readCached, writeCached } from "@/hooks/useCachedState";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";
import { SERIES_GAMES } from "@/domain/simulation/simulation";

/**
 * Modes on the home page: the mode tiles act as tabs. Tapping a tile shows
 * that mode's panel: for a 1v1 mode, a sliding scale to pick the CPU level
 * (with that CPU's rating in the mode) beside Play vs CPU and Play online;
 * for the solo and group modes, a Play button. Under it, the all-time top 5:
 *   - 1v1 modes and The Cut: rating (public.ratings; games against people and
 *     the CPU both move it)
 *   - Gauntlet: longest win streak
 *   - Playoff Run: titles, then finals, semis and runs
 *
 * Collapsed by default: only the tiles show until the player taps one, which
 * opens that mode's panel; tapping the open mode again closes it.
 */

interface ModeInfo {
  /** Matches games.mode as written by saveModeGame. */
  id: string;
  name: string;
  emoji: string;
  color: string;
  href: string;
  tagline: string;
  /** Who you play: "1v1" modes work vs the CPU and online; "Solo" runs are vs the CPU; "Group" is 3–8 GMs. */
  kind: "1v1" | "Solo" | "Group";
  /** Where it can be played, shown on the tile (many modes are more than one kind of game). */
  plays: ("Solo" | "CPU" | "Online" | "Friends")[];
  /** Not built yet: shown greyed out with a Soon tag. */
  soon?: boolean;
}

const EVERYWHERE: ModeInfo["plays"] = ["CPU", "Online", "Friends"];

// 1v1 modes first (vs the CPU any time, rated online), then the solo runs, then the group mode.
const MODES: ModeInfo[] = [
  {
    id: "standard",
    name: "Standard",
    emoji: "⭐",
    color: STANDARD_MODE_COLOR,
    href: "/draft?category=random",
    tagline: `${ROSTER_SIZE} slots · $${STARTING_BUDGET} each · best-of-${SERIES_GAMES}`,
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "blacktop",
    name: "Blacktop",
    emoji: "🏀",
    color: ALT_MODE_COLOR,
    href: "/blacktop",
    tagline: "3v3 · $15 each · one game to 21",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "full-gm",
    name: "Full GM",
    emoji: "📋",
    color: ALT_MODE_COLOR,
    href: "/full-gm",
    tagline: "13-man roster · $100 · leftover money builds facilities",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "deficit",
    name: "Deficit",
    emoji: "📉",
    color: ALT_MODE_COLOR,
    href: "/deficit",
    tagline: "One GM starts $5–15 short",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "mystery",
    name: "Mystery",
    emoji: "❓",
    color: ALT_MODE_COLOR,
    href: "/mystery",
    tagline: "Players hidden until they're won · buy hints",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "nomination",
    name: "Nomination",
    emoji: "🎯",
    color: ALT_MODE_COLOR,
    href: "/nomination",
    tagline: "Take turns picking who's up for bid",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "sunk-cost",
    name: "Sunk Cost",
    emoji: "💸",
    color: ALT_MODE_COLOR,
    href: "/sunk-cost",
    tagline: "$50 · lose a bid, still pay it",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "xfactor",
    name: "X-Factor",
    emoji: "✨",
    color: ALT_MODE_COLOR,
    href: "/x-factor",
    tagline: "Every player has a trait that may swing a game",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "gauntlet",
    name: "Gauntlet",
    emoji: "🔥",
    color: ALT_MODE_COLOR,
    href: "/gauntlet",
    tagline: "A tougher CPU every round · how far can you go?",
    kind: "Solo",
    plays: ["Solo"],
  },
  {
    id: "playoff-run",
    name: "Playoff Run",
    emoji: "🏆",
    color: ALT_MODE_COLOR,
    href: "/playoff-run",
    tagline: "8 GMs draft from one 40-player pool · then a bracket",
    kind: "Solo",
    plays: EVERYWHERE,
  },
  {
    id: "group-gauntlet",
    name: "The Cut",
    emoji: "✂️",
    color: ALT_MODE_COLOR,
    href: "/the-cut",
    tagline: "Lowest team score is cut each round · last one standing",
    kind: "Group",
    plays: ["CPU", "Online", "Friends"],
  },
  {
    id: "sealed-list",
    name: "Sealed List",
    emoji: "📝",
    color: ALT_MODE_COLOR,
    href: "/sealed-list",
    tagline: "Hand in every bid before it starts · then watch it play out",
    kind: "1v1",
    plays: ["CPU"],
  },
  {
    id: "second-price",
    name: "Second Price",
    emoji: "2️⃣",
    color: ALT_MODE_COLOR,
    href: "/second-price",
    tagline: "Top bid wins, but pays the runner-up's bid",
    kind: "1v1",
    plays: ["CPU"],
  },
  {
    id: "falling-price",
    name: "Falling Price",
    emoji: "⌛",
    color: ALT_MODE_COLOR,
    href: "/falling-price",
    tagline: "The price ticks down live · first GM to grab him gets him",
    kind: "1v1",
    plays: ["CPU"],
  },
  {
    id: "package-deal",
    name: "Package Deal",
    emoji: "🔗",
    color: ALT_MODE_COLOR,
    href: "/package-deal",
    tagline: "Players come up in pairs · one bid buys both · your worst one is cut",
    kind: "1v1",
    plays: ["CPU"],
  },
  {
    id: "downhill",
    name: "Downhill",
    emoji: "⛷️",
    color: ALT_MODE_COLOR,
    href: "/downhill",
    tagline: "Every bid must be lower than your last one",
    kind: "1v1",
    plays: ["CPU"],
  },
  // Coming soon.
  {
    id: "career",
    name: "Story Mode",
    emoji: "📖",
    color: ALT_MODE_COLOR,
    href: "#",
    tagline: "Build one franchise over seasons · trades, contracts, rivals",
    kind: "Solo",
    plays: [],
    soon: true,
  },
  {
    id: "steal",
    name: "Steal",
    emoji: "✋",
    color: ALT_MODE_COLOR,
    href: "#",
    tagline: "Once a draft, take a player the CPU just won · pay his price + $2",
    kind: "1v1",
    plays: [],
    soon: true,
  },
  {
    id: "open-book",
    name: "Open Book",
    emoji: "👀",
    color: ALT_MODE_COLOR,
    href: "#",
    tagline: "See the whole pool and its order up front · plan every bid",
    kind: "1v1",
    plays: [],
    soon: true,
  },
  {
    id: "bidding-war",
    name: "Bidding War",
    emoji: "🔨",
    color: ALT_MODE_COLOR,
    href: "#",
    tagline: "No blind bids · raise $1 at a time until someone drops out",
    kind: "1v1",
    plays: [],
    soon: true,
  },
];

const TOP_N = 5;

interface ModeLeaderRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  wins: number;
  losses: number;
  net_wins: number;
  /** Gauntlet only: longest consecutive-win streak. */
  best_streak?: number;
  /** Modes with a column table (Playoff, Deficit): one cell per STAT_COLUMNS entry. */
  stats?: StatCell[];
}

interface StatCell {
  text: string;
  /** Dimmed when the GM has nothing here yet. */
  empty: boolean;
  /** The column the board is ranked by (amber); the first column unless set. */
  main?: boolean;
}

/**
 * Column-table standings, left to right in ranking order: each column breaks
 * ties in the one before. Wins boards break remaining ties by fewer games.
 */
const RATING_COLUMNS = [{ label: "Rating", title: "Rating in this mode" }];

const STAT_COLUMNS: Record<string, { label: string; title: string }[]> = {
  "group-gauntlet": RATING_COLUMNS,
  "playoff-run": [
    { label: "🏆", title: "Championships" },
    { label: "Finals", title: "Finals appearances" },
    { label: "Semis", title: "Semifinal appearances" },
    { label: "Runs", title: "Runs played" },
  ],
};

const GAUNTLET_COLUMNS = [{ label: "Streak", title: "Best streak" }];

/** Every board has column names: its own, or Rating (Streak for Gauntlet). */
const columnsFor = (modeId: string) =>
  STAT_COLUMNS[modeId] ?? (modeId === "gauntlet" ? GAUNTLET_COLUMNS : RATING_COLUMNS);

/** The vs CPU page's remembered level (app/play/cpu). */
const CPU_LEVEL_KEY = "cgm-cpu-difficulty";

const CPU_RANDOM_KEY = "cgm-cpu-random";

/** A mode's link with the CPU level on it ("random" picks one now). */
function withLevel(href: string, level: CpuTier | "random"): string {
  const tier = level === "random" ? CPU_TIER_IDS[Math.floor(Math.random() * CPU_TIER_IDS.length)] : level;
  return `${href}${href.includes("?") ? "&" : "?"}diff=${tier}`;
}

/** The group modes played against a whole field of CPUs, and their online lobby's key. */
const GROUP_LOBBY: Record<string, "playoff-run" | "gauntlet"> = {
  "playoff-run": "playoff-run",
  "group-gauntlet": "gauntlet",
};

/** What each board ranks by; every other mode ranks by rating. */
const STANDINGS_LABEL: Record<string, string> = {
  gauntlet: "best streak",
  "playoff-run": "deepest runs",
};

/**
 * The paid rating a mode's board shows (The Cut is rated as "gauntlet"), or
 * null if the board ranks by something else or its rating isn't paid.
 */
function ratingFormatOf(modeId: string): string | null {
  if (modeId in STANDINGS_LABEL) return null;
  const format = modeId === "group-gauntlet" ? "gauntlet" : modeId;
  return RATING_PAY_FORMATS.includes(format) ? format : null;
}

export default function AlternativeModes() {
  const { user, signInWithGoogle } = useAuth();
  const unlocks = useModeStatuses();
  /** A signed-in player's status for a locked mode (null when it's open, or signed out). */
  const lockOf = (id: string) => {
    const st = unlocks.modes?.find((x) => x.id === id);
    return st && !st.unlocked ? st : null;
  };
  const modes = MODES;
  // Nothing open until the player taps a mode; tapping it again closes it.
  const [modeId, setModeId] = useState<string | null>(null);
  // The CPU level for "Play vs CPU": the same one the vs CPU page remembers.
  const [level, setLevel] = useState<CpuTier | "random">("starter");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CPU_LEVEL_KEY);
      if (localStorage.getItem(CPU_RANDOM_KEY) === "1") setLevel("random");
      else if (saved && (CPU_TIER_IDS as readonly string[]).includes(saved)) setLevel(saved as CpuTier);
    } catch {
      /* storage unavailable */
    }
  }, []);
  const chooseLevel = (t: CpuTier | "random") => {
    setLevel(t);
    try {
      localStorage.setItem(CPU_RANDOM_KEY, t === "random" ? "1" : "0");
      if (t !== "random") localStorage.setItem(CPU_LEVEL_KEY, t);
    } catch {
      /* storage unavailable */
    }
  };
  const [rows, setRows] = useState<ModeLeaderRow[] | null>(null);
  const [loading, setLoading] = useState(true);

  const mode = modes.find((m) => m.id === modeId) ?? null;
  const cpuRatings = useCpuRatings(mode?.kind === "1v1" ? mode.id : null);

  // Play online: join the oldest open game of this mode, or open one (as Online's finder does).
  const router = useRouter();
  const [finding, setFinding] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  async function playOnline(id: string) {
    if (!user) {
      void signInWithGoogle();
      return;
    }
    setFinding(true);
    setOnlineError(null);
    const result = await matchAction({ op: "quick", mode: id, format: "rounds" });
    setFinding(false);
    if (!result.ok) {
      setOnlineError(result.error);
      return;
    }
    router.push(`/match/${result.data.id as string}`);
  }

  // Playoff Run and The Cut online: join the open lobby for that mode (or open one).
  async function joinLobby(key: "playoff-run" | "gauntlet") {
    if (!user) {
      void signInWithGoogle();
      return;
    }
    setFinding(true);
    setOnlineError(null);
    const res = await groupAction({ op: "online_lobby", mode: key, join: true });
    setFinding(false);
    if (!res.ok) {
      setOnlineError(res.error);
      return;
    }
    router.push(`/group/${(res.data as { id: string }).id}`);
  }

  function select(id: string) {
    setOnlineError(null);
    setModeId((current) => (current === id ? null : id));
  }

  // Standings show at once from the cache when there are any, and refresh behind.
  useEffect(() => {
    if (!modeId) return;
    let active = true;
    const cached = cachedStandings(modeId);
    setRows(cached);
    setLoading(!cached);
    void loadStandings(modeId).then((r) => {
      if (!active) return;
      setRows(r);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [modeId]);

  // How many tiles fit on a row right now, to put the open panel under the right one.
  const gridRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(5);
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const measure = () => setCols(Math.max(1, getComputedStyle(el).gridTemplateColumns.split(" ").length));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const openIndex = mode ? modes.findIndex((m) => m.id === mode.id) : -1;
  const panelAfter = openIndex < 0 ? -1 : Math.min(modes.length - 1, Math.floor(openIndex / cols) * cols + cols - 1);

  const panel = (mode: ModeInfo) => {
    const locked = lockOf(mode.id);
    if (locked) {
      return (
        <div
          className="rounded-[18px] border p-4 sm:p-5"
          style={{ borderColor: `${mode.color}55`, background: "#121212" }}
        >
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <EmojiIcon emoji={mode.emoji} style={{ color: mode.color }} />
            {mode.name}
            <Icon name="lock" className="text-[18px] text-neutral-400" />
          </h3>
          <p className="mb-3 mt-0.5 text-sm text-neutral-400">{mode.tagline}</p>
          <ModeUnlockActions status={locked} buy={unlocks.buy} compact />
        </div>
      );
    }
    const versus = mode.kind === "1v1";
    const online = versus && mode.plays.includes("Online");
    // Playoff Run and The Cut: against all seven CPU levels at once (no level to pick), or online.
    const lobby = GROUP_LOBBY[mode.id];
    return (
      <div
        className="rounded-[18px] border p-4 sm:p-5"
        style={{ borderColor: `${mode.color}55`, background: "#121212" }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <EmojiIcon emoji={mode.emoji} style={{ color: mode.color }} />
              {mode.name}
            </h3>
            <p className="mt-0.5 text-sm text-neutral-400">{mode.tagline}</p>
          </div>
          {!versus &&
            !lobby &&
            (mode.kind === "Group" && !user ? (
              <button
                onClick={() => void signInWithGoogle()}
                className="inline-flex min-h-12 shrink-0 items-center rounded-[14px] px-5 text-[15px] font-extrabold text-neutral-950 transition hover:brightness-110"
                style={{ background: mode.color }}
              >
                Sign in to play
              </button>
            ) : (
              <Link
                href={mode.href}
                className="inline-flex min-h-12 shrink-0 items-center rounded-[14px] px-6 text-[15px] font-extrabold text-neutral-950 transition hover:brightness-110"
                style={{ background: mode.color }}
              >
                Play
              </Link>
            ))}
        </div>

        {lobby && (
          <div className="mt-3 flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <Link
                href={mode.href}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-[14px] px-4 text-[15px] font-extrabold text-neutral-950 transition hover:brightness-110"
                style={{ background: mode.color }}
              >
                <Icon name="smart_toy" /> Play vs CPUs
              </Link>
              <button
                onClick={() => void joinLobby(lobby)}
                disabled={finding}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-[14px] bg-teal-400 px-4 text-[15px] font-extrabold text-teal-950 transition hover:bg-teal-300 disabled:opacity-60"
              >
                <Icon name="public" /> {finding ? "Joining…" : user ? "Play online" : "Sign in · online"}
              </button>
            </div>
            <p className="text-center text-2xs text-neutral-500">
              {onlineError ??
                "Vs CPUs: one GM at each level, Rookie to Legend · Online joins the open lobby, which starts when it's full"}
            </p>
          </div>
        )}

        {versus && (
          <div className="mt-3 flex flex-col gap-2">
            <CpuLevelSlider level={level} onChange={chooseLevel} ratings={cpuRatings} />
            <div className={`grid gap-2 ${online ? "grid-cols-2" : "grid-cols-1"}`}>
              <Link
                href={mode.href}
                // The CPU level goes on as you tap (a Random level is picked then).
                onClick={(e) => {
                  e.preventDefault();
                  router.push(withLevel(mode.href, level));
                }}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-[14px] px-4 text-[15px] font-extrabold text-neutral-950 transition hover:brightness-110"
                style={{ background: mode.color }}
              >
                <Icon name="smart_toy" /> Play vs CPU
              </Link>
              {online && (
                <button
                  onClick={() => void playOnline(mode.id)}
                  disabled={finding}
                  className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-[14px] bg-teal-400 px-4 text-[15px] font-extrabold text-teal-950 transition hover:bg-teal-300 disabled:opacity-60"
                >
                  <Icon name="public" /> {finding ? "Finding…" : user ? "Play online" : "Sign in · online"}
                </button>
              )}
            </div>
            {online && (
              <p className="text-center text-2xs text-neutral-500">
                {onlineError ?? "Online joins an open game of this mode, or opens one · a day a move · rated"}
              </p>
            )}
          </div>
        )}

        <div className="mt-3 border-t border-neutral-800/50 pt-3">
          <p className="mb-1 text-3xs font-bold uppercase tracking-widest text-neutral-500">
            Standings · {STANDINGS_LABEL[mode.id] ?? "rating"}
          </p>
          {ratingFormatOf(mode.id) ? (
            <PrizeLine
              prizes={hourlyPrizes(ratingFormatOf(mode.id)!)}
              per="hr"
              when="every hour"
              note={RATING_BOARD_RULE}
              className="mb-2"
            />
          ) : (
            <PrizeLine
              note={
                mode.id in STANDINGS_LABEL
                  ? "Its top 5 by rating earn coins every hour: see Top rated on the Online page."
                  : undefined
              }
              className="mb-2"
            />
          )}
          {loading ? (
            <div className="flex flex-col gap-1.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-9 animate-pulse rounded-lg bg-neutral-900/70" />
              ))}
            </div>
          ) : !rows || rows.length === 0 ? (
            <p className="py-4 text-center text-xs text-neutral-600">No games yet. Be the first on the board!</p>
          ) : (
            <ol className="flex flex-col gap-1">
              <li className="flex items-center gap-2.5 px-3 text-4xs font-bold uppercase tracking-wider text-neutral-600">
                <span className="w-4 shrink-0" />
                <span className="flex-1">GM</span>
                {columnsFor(mode.id).map((c) => (
                  <span key={c.label} title={c.title} className="w-12 shrink-0 text-center sm:w-14">
                    <IconText text={c.label} />
                  </span>
                ))}
                {ratingFormatOf(mode.id) && (
                  <span title="Coins an hour for this place" className="w-14 shrink-0 text-right">
                    Coins
                  </span>
                )}
              </li>
              {rows.map((row, i) => {
                const isMe = user?.id === row.user_id;
                return (
                  <li key={row.user_id}>
                    <Link
                      href={`/profile/${row.user_id}`}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 transition hover:border-brand-500/50 ${
                        isMe ? "border-brand-500/40 bg-brand-500/5" : "border-neutral-800/60 bg-neutral-900/30"
                      }`}
                    >
                      <span className="w-4 shrink-0 text-center font-mono text-3xs font-bold text-neutral-500">
                        {i + 1}
                      </span>
                      <Avatar name={row.display_name} url={row.avatar_url} size={22} />
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
                        {row.display_name}
                        {isMe && <span className="ml-1 text-4xs font-bold uppercase text-brand-400">you</span>}
                      </span>
                      {row.stats ? (
                        row.stats.map((cell, ci) => (
                          <span
                            key={ci}
                            className={`w-12 shrink-0 whitespace-nowrap text-center font-mono text-2xs font-bold sm:w-14 sm:text-xs ${
                              cell.empty
                                ? "text-neutral-600"
                                : (cell.main ?? ci === 0)
                                  ? "text-brand-400"
                                  : "text-neutral-300"
                            }`}
                          >
                            {cell.text}
                          </span>
                        ))
                      ) : mode.id === "gauntlet" && row.best_streak != null ? (
                        <span className="w-12 shrink-0 text-center font-mono text-xs font-bold text-brand-400 sm:w-14">
                          <Icon name="local_fire_department" /> {row.best_streak}
                        </span>
                      ) : (
                        <span
                          className={`w-12 shrink-0 text-center font-mono text-xs font-bold sm:w-14 ${
                            row.net_wins > 0
                              ? "text-brand-400"
                              : row.net_wins === 0
                                ? "text-neutral-400"
                                : "text-red-400"
                          }`}
                        >
                          {row.net_wins > 0 ? "+" : ""}
                          {row.net_wins}
                        </span>
                      )}
                      {ratingFormatOf(mode.id) && (
                        <span className="w-14 shrink-0 text-right text-2xs sm:text-xs">
                          <Coins amount={hourlyCoins(ratingFormatOf(mode.id)!, i + 1)} per="hr" />
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    );
  };

  return (
    <section aria-labelledby="modes-h" className="flex w-full flex-col gap-3 text-left">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="modes-h" className="text-[13px] font-bold uppercase tracking-[0.16em] text-neutral-400">
          Modes
        </h2>
        <p className="text-[13px] text-neutral-400">Tap one for its standings</p>
      </div>

      <div
        ref={gridRef}
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
        role="tablist"
      >
        {modes.map((m, i) => {
          const selected = m.id === mode?.id;
          return (
            <Fragment key={m.id}>
              <button
                role="tab"
                aria-selected={selected}
                aria-expanded={selected}
                aria-disabled={m.soon || undefined}
                onClick={() => !m.soon && select(m.id)}
                // Start loading its standings as the pointer arrives, so they're there on the tap.
                onPointerEnter={() => !m.soon && void loadStandings(m.id, true)}
                onFocus={() => !m.soon && void loadStandings(m.id, true)}
                className={`flex min-h-[112px] min-w-0 flex-col gap-1.5 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
                  m.soon
                    ? "cursor-default border-dashed border-neutral-800 bg-transparent"
                    : selected
                      ? ""
                      : "border-neutral-800 bg-surface hover:border-neutral-600"
                }`}
                style={selected ? { borderColor: m.color, background: `${m.color}1a` } : undefined}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <EmojiIcon
                    emoji={m.emoji}
                    className={`shrink-0 text-[22px] ${m.soon ? "opacity-60" : ""}`}
                    style={{ color: m.color }}
                  />
                  <span
                    className={`min-w-0 truncate text-base font-extrabold sm:text-[17px] ${m.soon ? "text-neutral-400" : "text-white"}`}
                  >
                    {m.name}
                  </span>
                  {!m.soon && lockOf(m.id) && (
                    <Icon name="lock" className="shrink-0 text-[16px] text-neutral-500" aria-label="Locked" />
                  )}
                </span>
                <span className="text-xs leading-snug text-neutral-400 sm:text-[13px]">{m.tagline}</span>
                {m.soon && (
                  <span className="mt-auto self-start rounded-full border border-neutral-700 px-2 py-0.5 text-3xs font-bold uppercase tracking-[0.08em] text-neutral-400">
                    Coming soon
                  </span>
                )}
                {m.plays.length > 0 && (
                  <span className="mt-auto pt-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-neutral-500">
                    {m.plays.join(" · ")}
                  </span>
                )}
              </button>
              {/* The open mode's standings sit right under its row. */}
              {mode && i === panelAfter && <div className="col-span-full">{panel(mode)}</div>}
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Standings, kept for this visit and remembered in the browser: a mode's
 * board shows at once (last visit's, if that's all there is), and loads
 * again behind it. Hovering a tile loads its board ahead of the tap.
 */
const STANDINGS_FRESH_MS = 3 * 60_000;
const standingsCache = new Map<string, { at: number; rows: ModeLeaderRow[] }>();
const standingsLoading = new Map<string, Promise<ModeLeaderRow[]>>();
function cachedStandings(modeId: string): ModeLeaderRow[] | null {
  const hit = standingsCache.get(modeId);
  if (hit) return hit.rows;
  return typeof window !== "undefined" ? (readCached<ModeLeaderRow[]>(`standings:${modeId}`) ?? null) : null;
}

/** A mode's standings: from the cache if fresh (or if `ahead` and any are cached), else loaded once at a time. */
function loadStandings(modeId: string, ahead = false): Promise<ModeLeaderRow[]> {
  const hit = standingsCache.get(modeId);
  if (hit && (ahead || Date.now() - hit.at < STANDINGS_FRESH_MS)) return Promise.resolve(hit.rows);
  const pending = standingsLoading.get(modeId);
  if (pending) return pending;
  const p = fetchModeLeaderboard(modeId)
    .then((rows) => {
      standingsCache.set(modeId, { at: Date.now(), rows });
      writeCached(`standings:${modeId}`, rows);
      return rows;
    })
    .finally(() => standingsLoading.delete(modeId));
  standingsLoading.set(modeId, p);
  return p;
}

/**
 * Top GMs for one mode: by rating (every 1v1 mode and The Cut), except
 * Gauntlet (longest streak) and Playoff Run (deepest runs).
 */
async function fetchModeLeaderboard(modeId: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  if (modeId === "gauntlet") return fetchGauntletStreaks();
  // Playoff: titles, then finals, semis and runs as tiebreakers
  if (modeId === "playoff-run") return fetchPlayoffStandings();
  // The Cut is rated as "gauntlet" (group_matches.mode); the rest by their own id.
  return fetchRatingStandings(modeId === "group-gauntlet" ? "gauntlet" : modeId);
}

/** Gauntlet leaderboard: longest consecutive win streak per user. */
async function fetchGauntletStreaks(): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  // Fetch all gauntlet games ordered by time so we can compute streaks
  const { data: games, error } = await supabase
    .from("games")
    .select("user_id, user_won, played_at")
    .eq("mode", "gauntlet")
    .order("played_at", { ascending: true })
    .limit(10000);
  if (error) console.error("Gauntlet standings:", error.message);
  if (!games || games.length === 0) return [];

  // Group games by user in chronological order, compute longest streak
  const byUser = new Map<string, { wins: number; losses: number; bestStreak: number; currentStreak: number }>();
  for (const g of games as { user_id: string; user_won: boolean }[]) {
    const rec = byUser.get(g.user_id) ?? { wins: 0, losses: 0, bestStreak: 0, currentStreak: 0 };
    if (g.user_won) {
      rec.wins++;
      rec.currentStreak++;
      if (rec.currentStreak > rec.bestStreak) rec.bestStreak = rec.currentStreak;
    } else {
      rec.losses++;
      rec.currentStreak = 0;
    }
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({
      user_id,
      wins: r.wins,
      losses: r.losses,
      net_wins: r.wins - r.losses,
      best_streak: r.bestStreak,
    }))
    .sort((a, b) => b.best_streak - a.best_streak || b.wins - a.wins)
    .slice(0, TOP_N);

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in(
      "id",
      top.map((t) => t.user_id),
    );
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));

  return top.map((t) => ({
    ...t,
    display_name: (byId.get(t.user_id)?.display_name as string) ?? "GM",
    avatar_url: (byId.get(t.user_id)?.avatar_url as string | null) ?? null,
  }));
}

/**
 * How many rounds a saved Playoff run won (0 = out in the quarterfinals,
 * 3 = champion). Bracket saves store "roundsWon-lost" (e.g. "2-1" lost the
 * Finals, "3-0" won it); the very first version stored a 7-game series score
 * ("4-2"), which only tells us whether the run ended in a title.
 */
function playoffRoundsWon(seriesResult: string | null, won: boolean): number {
  if (won) return 3;
  const [a, b] = (seriesResult ?? "").split("-").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a + b > 3) return 0;
  return Math.min(Math.max(a, 0), 2);
}

/** Playoff leaderboard: titles, then finals, semis and total runs as tiebreakers. */
async function fetchPlayoffStandings(): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  const { data: games, error } = await supabase
    .from("games")
    .select("user_id, user_won, series_result")
    .eq("mode", "playoff-run")
    .limit(10000);
  if (error) console.error("Playoff standings:", error.message);
  if (!games || games.length === 0) return [];

  const byUser = new Map<
    string,
    { titles: number; finals: number; semis: number; runs: number; wins: number; losses: number }
  >();
  for (const g of games as { user_id: string; user_won: boolean; series_result: string | null }[]) {
    const rec = byUser.get(g.user_id) ?? { titles: 0, finals: 0, semis: 0, runs: 0, wins: 0, losses: 0 };
    const rounds = playoffRoundsWon(g.series_result, g.user_won);
    rec.runs++;
    if (rounds >= 1) rec.semis++;
    if (rounds >= 2) rec.finals++;
    if (rounds >= 3) rec.titles++;
    if (g.user_won) rec.wins++;
    else rec.losses++;
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({
      user_id,
      wins: r.wins,
      losses: r.losses,
      net_wins: r.wins - r.losses,
      rank: [r.titles, r.finals, r.semis, r.runs],
    }))
    .sort((a, b) => compareRank(a.rank, b.rank))
    .slice(0, TOP_N)
    .map(({ rank, ...t }) => ({ ...t, stats: rank.map((n) => ({ text: String(n), empty: n === 0 })) }));

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in(
      "id",
      top.map((t) => t.user_id),
    );
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));

  return top.map((t) => ({
    ...t,
    display_name: (byId.get(t.user_id)?.display_name as string) ?? "GM",
    avatar_url: (byId.get(t.user_id)?.avatar_url as string | null) ?? null,
  }));
}

/** Higher wins in each column, left to right. */
function compareRank(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (b[i] !== a[i]) return b[i] - a[i];
  return 0;
}

/** A mode's top GMs by rating (at least one rated game in it). */
async function fetchRatingStandings(format: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  const now = new Date();
  const { data, error } = await supabase
    .from("ratings")
    .select("user_id, format, rating, wins, losses, updated_at")
    .eq("format", format)
    .gte("updated_at", activeSince(now).toISOString())
    .order("rating", { ascending: false })
    .limit(200);
  if (error) console.error(`${format} ratings:`, error.message);
  // The same board that's paid every hour (src/domain/progression/ratingPay).
  const top = ratingBoard((data ?? []) as RatingStanding[], format, now).map((r) => ({
    user_id: r.user_id,
    wins: r.wins,
    losses: r.losses,
    net_wins: r.wins - r.losses,
    stats: [{ text: String(Math.round(r.rating)), empty: false }],
  }));
  return withProfiles(top);
}

/** Attach display names and avatars. */
async function withProfiles<T extends { user_id: string }>(
  rows: T[],
): Promise<(T & { display_name: string; avatar_url: string | null })[]> {
  if (!supabase || rows.length === 0) return [];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in(
      "id",
      rows.map((t) => t.user_id),
    );
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));
  return rows.map((t) => ({
    ...t,
    display_name: (byId.get(t.user_id)?.display_name as string) ?? "GM",
    avatar_url: (byId.get(t.user_id)?.avatar_url as string | null) ?? null,
  }));
}
