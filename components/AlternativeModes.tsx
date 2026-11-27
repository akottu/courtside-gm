"use client";

import Icon, { EmojiIcon, IconText } from "@/components/Icon";
import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { ALT_MODE_COLOR, STANDARD_MODE_COLOR } from "@/lib/modes";
import { CPU_TIER_IDS, DIFFICULTY_LABELS, type CpuTier } from "@/lib/cpu";

/**
 * Alternative Modes on the home page: six mode tiles act as tabs. Tapping a
 * tile shows that mode's Play button and its all-time top 5:
 *   - Gauntlet: longest win streak
 *   - The Cut (the group elimination mode): its rating
 *   - Playoff: titles, then finals, semis and runs
 *   - Deficit: wins, then the biggest budget gap won from
 *   - Mystery, Blacktop, Full GM, Nomination: total wins
 * Losses never cost a spot in any of them, so trying a mode is free.
 * Standings come from every row in public.games with that mode (Gauntlet's
 * from public.ratings).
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
    tagline: "5 slots · $25 each · best-of-7",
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
    href: "/play/friends?mode=gauntlet",
    tagline: "Lowest team score is cut each round · last one standing",
    kind: "Group",
    plays: ["Online", "Friends"],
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
const WINS_COLUMNS = [{ label: "Wins", title: "Games won" }];

const STAT_COLUMNS: Record<string, { label: string; title: string }[]> = {
  "group-gauntlet": [{ label: "Rating", title: "The Cut rating" }],
  "playoff-run": [
    { label: "🏆", title: "Championships" },
    { label: "Finals", title: "Finals appearances" },
    { label: "Semis", title: "Semifinal appearances" },
    { label: "Runs", title: "Runs played" },
  ],
  mystery: WINS_COLUMNS,
  blacktop: WINS_COLUMNS,
  "full-gm": WINS_COLUMNS,
  // Ranked by wins first; the biggest gap won from sits beside it as the tiebreak.
  deficit: [
    { label: "Best", title: "Biggest budget gap won from" },
    { label: "Wins", title: "Series won" },
  ],
};

const GAUNTLET_COLUMNS = [{ label: "Streak", title: "Best streak" }];

/** Every board has column names: its own, or Wins (Streak for Gauntlet). */
const columnsFor = (modeId: string) =>
  STAT_COLUMNS[modeId] ?? (modeId === "gauntlet" ? GAUNTLET_COLUMNS : WINS_COLUMNS);

/** The vs CPU page's remembered level (app/play/cpu). */
const CPU_LEVEL_KEY = "cgm-cpu-difficulty";

const CPU_RANDOM_KEY = "cgm-cpu-random";

/** A mode's link with the CPU level on it ("random" picks one now). */
function withLevel(href: string, level: CpuTier | "random"): string {
  const tier = level === "random" ? CPU_TIER_IDS[Math.floor(Math.random() * CPU_TIER_IDS.length)] : level;
  return `${href}${href.includes("?") ? "&" : "?"}diff=${tier}`;
}

const STANDINGS_LABEL: Record<string, string> = {
  standard: "total wins",
  gauntlet: "best streak",
  "group-gauntlet": "The Cut rating",
  "playoff-run": "deepest runs",
  deficit: "total wins",
  mystery: "total wins",
  blacktop: "total wins",
  "full-gm": "total wins",
  nomination: "total wins",
  "sunk-cost": "total wins",
  xfactor: "total wins",
  "second-price": "total wins",
  "sealed-list": "total wins",
  "package-deal": "total wins",
  "falling-price": "total wins",
  downhill: "total wins",
};

export default function AlternativeModes() {
  const { user, signInWithGoogle } = useAuth();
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

  function select(id: string) {
    setModeId((current) => (current === id ? null : id));
  }

  useEffect(() => {
    if (!modeId) return;
    let active = true;
    setLoading(true);
    void fetchModeLeaderboard(modeId).then((r) => {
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

  const panel = (mode: ModeInfo) => (
    <div className="rounded-[18px] border p-4 sm:p-5" style={{ borderColor: `${mode.color}55`, background: "#121212" }}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <EmojiIcon emoji={mode.emoji} style={{ color: mode.color }} />
            {mode.name}
          </h3>
          <p className="mt-0.5 text-sm text-neutral-400">{mode.tagline}</p>
        </div>
        {mode.kind === "Group" && !user ? (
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
            // The CPU level goes on as you tap (a Random level is picked then).
            onClick={(e) => {
              if (mode.kind !== "1v1") return;
              e.preventDefault();
              window.location.href = withLevel(mode.href, level);
            }}
            className="inline-flex min-h-12 shrink-0 items-center rounded-[14px] px-6 text-[15px] font-extrabold text-neutral-950 transition hover:brightness-110"
            style={{ background: mode.color }}
          >
            {mode.kind === "1v1" ? "Play vs CPU" : "Play"}
          </Link>
        )}
      </div>

      {mode.kind === "1v1" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-neutral-400">
            CPU
            <select
              value={level}
              onChange={(e) => chooseLevel(e.target.value as CpuTier | "random")}
              className="min-h-9 rounded-lg border border-neutral-700 bg-[#0d0d0d] px-2 text-sm font-semibold text-white"
            >
              {CPU_TIER_IDS.map((t) => (
                <option key={t} value={t}>
                  {DIFFICULTY_LABELS[t]}
                </option>
              ))}
              <option value="random">Random</option>
            </select>
          </label>
          {mode.plays.includes("Online") && (
            <Link
              href="/play/online"
              className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-neutral-700 px-3 text-xs font-bold text-neutral-200 hover:border-neutral-500"
            >
              Play online instead <Icon name="arrow_forward" />
            </Link>
          )}
        </div>
      )}

      <div className="mt-3 border-t border-neutral-800/50 pt-3">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-neutral-500">
          Standings{mode.kind === "1v1" ? " vs CPU" : ""} · {STANDINGS_LABEL[mode.id] ?? "net wins"}
        </p>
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
            <li className="flex items-center gap-2.5 px-3 text-[9px] font-bold uppercase tracking-wider text-neutral-600">
              <span className="w-4 shrink-0" />
              <span className="flex-1">GM</span>
              {columnsFor(mode.id).map((c) => (
                <span key={c.label} title={c.title} className="w-10 shrink-0 text-center sm:w-12">
                  <IconText text={c.label} />
                </span>
              ))}
            </li>
            {rows.map((row, i) => {
              const isMe = user?.id === row.user_id;
              return (
                <li key={row.user_id}>
                  <Link
                    href={`/profile/${row.user_id}`}
                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 transition hover:border-amber-500/50 ${
                      isMe ? "border-amber-500/40 bg-amber-500/5" : "border-neutral-800/60 bg-neutral-900/30"
                    }`}
                  >
                    <span className="w-4 shrink-0 text-center font-mono text-[10px] font-bold text-neutral-500">
                      {i + 1}
                    </span>
                    <Avatar name={row.display_name} url={row.avatar_url} size={22} />
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
                      {row.display_name}
                      {isMe && <span className="ml-1 text-[9px] font-bold uppercase text-amber-400">you</span>}
                    </span>
                    {row.stats ? (
                      row.stats.map((cell, ci) => (
                        <span
                          key={ci}
                          className={`w-10 shrink-0 text-center font-mono text-xs font-bold sm:w-12 ${
                            cell.empty
                              ? "text-neutral-600"
                              : (cell.main ?? ci === 0)
                                ? "text-amber-400"
                                : "text-neutral-300"
                          }`}
                        >
                          {cell.text}
                        </span>
                      ))
                    ) : mode.id === "gauntlet" && row.best_streak != null ? (
                      <span className="w-10 shrink-0 text-center font-mono text-xs font-bold text-amber-400 sm:w-12">
                        <Icon name="local_fire_department" /> {row.best_streak}
                      </span>
                    ) : (
                      <span
                        className={`w-10 shrink-0 text-center font-mono text-xs font-bold sm:w-12 ${
                          row.net_wins > 0 ? "text-amber-400" : row.net_wins === 0 ? "text-neutral-400" : "text-red-400"
                        }`}
                      >
                        {row.net_wins > 0 ? "+" : ""}
                        {row.net_wins}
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
                className={`flex min-h-[112px] min-w-0 flex-col gap-1.5 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
                  m.soon
                    ? "cursor-default border-dashed border-neutral-800 bg-transparent"
                    : selected
                      ? ""
                      : "border-neutral-800 bg-[#121212] hover:border-neutral-600"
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
                </span>
                <span className="text-xs leading-snug text-neutral-400 sm:text-[13px]">{m.tagline}</span>
                {m.soon && (
                  <span className="mt-auto self-start rounded-full border border-neutral-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-neutral-400">
                    Coming soon
                  </span>
                )}
                {m.plays.length > 0 && (
                  <span className="mt-auto pt-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-500">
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
 * Top GMs for one mode by net wins. Uses the get_mode_leaderboard RPC
 * (supabase/mode-leaderboard.sql) and falls back to aggregating games
 * client-side if the RPC hasn't been created yet.
 */
async function fetchModeLeaderboard(modeId: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  // Gauntlet: rank by longest consecutive win streak
  if (modeId === "gauntlet") return fetchGauntletStreaks();
  // Standard games vs the CPU are saved as "cpu".
  if (modeId === "standard") return fetchWinsStandings("cpu");
  // The Cut (group_matches.mode "gauntlet"): its rating
  if (modeId === "group-gauntlet") return fetchRatingStandings("gauntlet");
  // Playoff: titles, then finals, semis and runs as tiebreakers
  if (modeId === "playoff-run") return fetchPlayoffStandings();
  // Deficit: wins, then the biggest budget gap won from, then fewer games
  if (modeId === "deficit") return fetchDeficitStandings();
  // Mystery, Blacktop, Full GM: wins, then fewer games
  if (
    modeId === "mystery" ||
    modeId === "blacktop" ||
    modeId === "full-gm" ||
    modeId === "nomination" ||
    modeId === "sunk-cost" ||
    modeId === "second-price" ||
    modeId === "sealed-list" ||
    modeId === "package-deal" ||
    modeId === "falling-price" ||
    modeId === "downhill" ||
    modeId === "xfactor"
  )
    return fetchWinsStandings(modeId);

  const { data, error } = await supabase.rpc("get_mode_leaderboard", { p_mode: modeId, p_limit: TOP_N });
  if (!error && data) {
    return (data as Record<string, unknown>[]).map((r) => ({
      user_id: String(r.user_id),
      display_name: (r.display_name as string) ?? "GM",
      avatar_url: (r.avatar_url as string | null) ?? null,
      wins: Number(r.wins),
      losses: Number(r.losses),
      net_wins: Number(r.net_wins),
    }));
  }

  // Fallback: every game of this mode, aggregated per user.
  const { data: games } = await supabase.from("games").select("user_id, user_won").eq("mode", modeId).limit(10000);
  if (!games || games.length === 0) return [];

  const byUser = new Map<string, { wins: number; losses: number }>();
  for (const g of games as { user_id: string; user_won: boolean }[]) {
    const rec = byUser.get(g.user_id) ?? { wins: 0, losses: 0 };
    if (g.user_won) rec.wins++;
    else rec.losses++;
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({ user_id, ...r, net_wins: r.wins - r.losses }))
    .sort((a, b) => b.net_wins - a.net_wins || b.wins - a.wins)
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

const CPU_BUDGET = 25;

/**
 * Deficit leaderboard: total wins, so playing a hard game never costs you a
 * spot. Ties go to the biggest budget gap won from ($25 minus your budget),
 * then to fewer games played. Games saved before start_budget existed count
 * toward wins and games but have no gap.
 */
async function fetchDeficitStandings(): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];

  type Row = { user_id: string; user_won: boolean; start_budget?: number | null };
  const first = await supabase
    .from("games")
    .select("user_id, user_won, start_budget")
    .eq("mode", "deficit")
    .limit(10000);
  let games = first.data as Row[] | null;
  let error = first.error;
  if (error) {
    // start_budget column not added yet (supabase/start-budget.sql)
    const retry = await supabase.from("games").select("user_id, user_won").eq("mode", "deficit").limit(10000);
    games = retry.data as Row[] | null;
    error = retry.error;
  }
  if (error) console.error("Deficit standings:", error.message);
  if (!games || games.length === 0) return [];

  const byUser = new Map<string, { wins: number; losses: number; best: number }>();
  for (const g of games as Row[]) {
    const rec = byUser.get(g.user_id) ?? { wins: 0, losses: 0, best: 0 };
    if (g.user_won) {
      rec.wins++;
      if (g.start_budget != null) rec.best = Math.max(rec.best, CPU_BUDGET - g.start_budget);
    } else rec.losses++;
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({
      user_id,
      wins: r.wins,
      losses: r.losses,
      net_wins: r.wins - r.losses,
      best: r.best,
      played: r.wins + r.losses,
    }))
    // Fewer games ranks higher at the very end, so negate it.
    .sort((a, b) => compareRank([a.wins, a.best, -a.played], [b.wins, b.best, -b.played]))
    .slice(0, TOP_N)
    .map(({ best, ...t }) => ({
      ...t,
      stats: [
        { text: best > 0 ? `$${best}` : "–", empty: best === 0 },
        { text: String(t.wins), empty: t.wins === 0, main: true },
      ],
    }));

  return withProfiles(top);
}

/** A group mode's top GMs by rating (at least one game in it). */
async function fetchRatingStandings(format: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("ratings")
    .select("user_id, rating, wins, losses")
    .eq("format", format)
    .order("rating", { ascending: false })
    .limit(50);
  if (error) console.error(`${format} ratings:`, error.message);
  const top = ((data ?? []) as { user_id: string; rating: number; wins: number; losses: number }[])
    .filter((r) => r.wins + r.losses > 0)
    .slice(0, TOP_N)
    .map((r) => ({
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

/** Wins-only leaderboard (Mystery, Blacktop, Full GM, Nomination): total wins, ties to fewer games played. */
async function fetchWinsStandings(modeId: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  const { data: games, error } = await supabase
    .from("games")
    .select("user_id, user_won")
    .eq("mode", modeId)
    .limit(10000);
  if (error) console.error(`${modeId} standings:`, error.message);
  if (!games || games.length === 0) return [];

  const byUser = new Map<string, { wins: number; losses: number }>();
  for (const g of games as { user_id: string; user_won: boolean }[]) {
    const rec = byUser.get(g.user_id) ?? { wins: 0, losses: 0 };
    if (g.user_won) rec.wins++;
    else rec.losses++;
    byUser.set(g.user_id, rec);
  }

  const top = Array.from(byUser.entries())
    .map(([user_id, r]) => ({ user_id, ...r, net_wins: r.wins - r.losses }))
    .sort((a, b) => compareRank([a.wins, -(a.wins + a.losses)], [b.wins, -(b.wins + b.losses)]))
    .slice(0, TOP_N)
    .map((t) => ({
      ...t,
      stats: [{ text: String(t.wins), empty: t.wins === 0 }],
    }));

  return withProfiles(top);
}
