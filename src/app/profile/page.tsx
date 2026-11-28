"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { CPU_TIER_IDS, DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import ModeRatings from "@/components/progression/ModeRatings";
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import AchievementsPanel from "@/components/progression/AchievementsPanel";
import AvatarPicker from "@/components/profile/AvatarPicker";
import CollectionBook from "@/components/progression/CollectionBook";
import DailyStreak from "@/components/progression/DailyStreak";
import FriendsLeaderboard from "@/components/social/FriendsLeaderboard";
import FriendsList from "@/components/social/FriendsList";
import GmLabel from "@/components/ui/GmLabel";
import NotificationPrefs from "@/components/profile/NotificationPrefs";
import DeleteAccount from "@/components/profile/DeleteAccount";
import PoolUnlockProgress from "@/components/progression/PoolUnlockProgress";
import SavedGameCard from "@/components/results/SavedGameCard";
import SiteHeader from "@/components/site/SiteHeader";
import GmName from "@/components/play/GmName";
import { useAuth } from "@/hooks/AuthContext";

import { fetchUserGames } from "@/data/gameRecords";
import { type GameRecord } from "@/domain/gameRecord";
import { computeProfileStats } from "@/domain/simulation/stats";
import { supabase } from "@/data/supabase";

const LIST_CAP = 5;

function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[18px] border border-neutral-800 bg-[#121212] px-4 py-3.5">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">{label}</p>
      <p className="mt-1.5 font-mono text-[26px] font-bold text-white">{value}</p>
      {sub && <p className="truncate text-[13px] text-neutral-400">{sub}</p>}
    </div>
  );
}

export default function ProfilePage() {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const { enabled, loading: authLoading, user, profile, displayName, avatarUrl, signInWithGoogle } = useAuth();
  const [games, setGames] = useState<GameRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gmTitle, setGmTitle] = useState<string | null>(null);
  const [gmTitleReason, setGmTitleReason] = useState<string | null>(null);

  const load = useCallback(async (userId: string) => {
    if (!supabase) return;
    setError(null);
    const result = await fetchUserGames(supabase, userId);
    if (result.ok) setGames(result.games);
    else setError(result.error);
    // Fetch gm_title and reason
    const { data: profile } = await supabase
      .from("profiles")
      .select("gm_title, gm_title_reason")
      .eq("id", userId)
      .single();
    if (profile?.gm_title) setGmTitle(profile.gm_title);
    if (profile?.gm_title_reason) setGmTitleReason(profile.gm_title_reason as string);
  }, []);

  useEffect(() => {
    if (!supabase || authLoading) return;
    if (!user) {
      setGames(null);
      return;
    }
    void load(user.id);
  }, [authLoading, user, load]);

  // CPU records only: head-to-head games have their own rating and section.
  const allCpuGames = useMemo(() => (games ?? []).filter((g) => !g.mode || g.mode === "cpu"), [games]);
  // Rated CPU games remember the level played; the record can be narrowed to one level.
  const [cpuLevel, setCpuLevel] = useState<string>("all");
  const cpuLevels = useMemo(() => CPU_TIER_IDS.filter((t) => allCpuGames.some((g) => g.cpu_tier === t)), [allCpuGames]);
  const cpuGames = useMemo(
    () => (cpuLevel === "all" ? allCpuGames : allCpuGames.filter((g) => g.cpu_tier === cpuLevel)),
    [allCpuGames, cpuLevel],
  );
  const pvpGames = useMemo(() => (games ?? []).filter((g) => g.mode === "pvp_async" || g.mode === "pvp_live"), [games]);
  const cpuStats = useMemo(() => computeProfileStats(cpuGames), [cpuGames]);
  const pvpStats = useMemo(() => computeProfileStats(pvpGames), [pvpGames]);
  const [statsTab, setStatsTab] = useState<"cpu" | "pvp">("cpu");
  const stats = statsTab === "cpu" ? cpuStats : pvpStats;
  const [pvpRatings, setPvpRatings] = useState<{ format: string; rating: number; wins: number; losses: number }[]>([]);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllH2H, setShowAllH2H] = useState(false);
  const [showAllGames, setShowAllGames] = useState(false);
  const [profileTab, setProfileTab] = useState<"stats" | "history" | "friends" | "customize" | "pools">("stats");

  useEffect(() => {
    if (!supabase || !user) return;
    void supabase
      .from("ratings")
      .select("format, rating, wins, losses")
      .eq("user_id", user.id)
      .then(({ data }) =>
        setPvpRatings((data ?? []) as { format: string; rating: number; wins: number; losses: number }[]),
      );
  }, [user]);

  const headToHead = useMemo(() => {
    const byOpp = new Map<string, { name: string; wins: number; losses: number }>();
    for (const g of pvpGames) {
      const name = g.opponent_name || "Opponent";
      const rec = byOpp.get(name) ?? { name, wins: 0, losses: 0 };
      if (g.user_won) rec.wins++;
      else rec.losses++;
      byOpp.set(name, rec);
    }
    return Array.from(byOpp.values()).sort((a, b) => b.wins + b.losses - (a.wins + a.losses));
  }, [pvpGames]);

  if (!enabled) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-2xl font-extrabold text-white">Profiles are unavailable</h1>
        <p className="text-sm text-neutral-400">
          This build has no Supabase credentials configured, so games aren&rsquo;t being saved. The game against the CPU
          still works.
        </p>
        <Link href="/" className="font-semibold text-amber-400 hover:text-amber-300">
          Back to the game
        </Link>
      </main>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen w-full max-w-[1120px] flex-col gap-7 px-4 pb-16 pt-6 sm:px-6">
        {authLoading ? (
          <p className="py-20 text-center text-sm text-neutral-500">Loading your profile&hellip;</p>
        ) : !user ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <h1 className="text-2xl font-extrabold text-white">Sign in to see your profile</h1>
            <p className="max-w-sm text-sm text-neutral-400">
              Your record, best rosters and full game history are saved to your account once you sign in.
            </p>
            <button
              onClick={() => void signInWithGoogle()}
              className="rounded-xl bg-amber-500 px-5 py-2.5 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-5">
              <Avatar name={displayName} url={avatarUrl} size={88} />
              <div className="min-w-0">
                <h1 className="text-[30px] font-extrabold tracking-tight text-white sm:text-[34px]">
                  <GmLabel name={displayName ?? "GM"} style={avatarUrl} />
                </h1>
                {gmTitle && (
                  <div>
                    <p className="text-base font-bold text-amber-200">&ldquo;{gmTitle}&rdquo;</p>
                    {gmTitleReason &&
                      gmTitleReason.length < 80 &&
                      !/keeping to|distinctive|1-3 words|actually,/i.test(gmTitleReason) && (
                        <p className="text-xs italic text-neutral-400">
                          {gmTitleReason
                            .replace(/\bThey've\b/g, "You've")
                            .replace(/\bthey've\b/g, "you've")
                            .replace(/\bThey\b/g, "You")
                            .replace(/\bthey\b/g, "you")
                            .replace(/\bTheir\b/g, "Your")
                            .replace(/\btheir\b/g, "your")
                            .replace(/\bThem\b/g, "You")
                            .replace(/\bthem\b/g, "you")}
                        </p>
                      )}
                  </div>
                )}
                <p className="mt-1 text-[13px] text-neutral-400">
                  {allCpuGames.length === 1 ? "1 game vs CPU" : `${allCpuGames.length} games vs CPU`}
                  {pvpGames.length > 0 && ` · ${pvpGames.length} head-to-head`}
                </p>
                {profile?.username && (
                  <p className="text-xs text-neutral-400">
                    courtsidegm.com/u/<span className="text-neutral-200">{profile.username}</span>
                  </p>
                )}
              </div>
            </div>
            {/* Profile tabs */}
            <div role="tablist" aria-label="Profile" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {(["stats", "history", "friends", "customize", "pools"] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={profileTab === t}
                  onClick={() => setProfileTab(t)}
                  className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition ${
                    profileTab === t
                      ? "border-amber-500 bg-[#1f1708] text-amber-400"
                      : "border-neutral-800 text-neutral-300 hover:border-neutral-600"
                  }`}
                >
                  {t === "stats"
                    ? "Stats"
                    : t === "history"
                      ? "History"
                      : t === "friends"
                        ? "Friends"
                        : t === "customize"
                          ? "Customize"
                          : "Pools"}
                </button>
              ))}
            </div>

            {profileTab === "friends" && (
              <>
                <FriendsList defaultExpanded />
                <FriendsLeaderboard />
              </>
            )}

            {profileTab === "customize" && (
              <div className="flex flex-col items-start gap-3 text-left [&>div]:text-left">
                <GmName prompt="Your GM name is" />
                <AvatarPicker alwaysOpen />
              </div>
            )}

            {profileTab === "pools" && (
              <>
                <PoolUnlockProgress />
                <CollectionBook />
              </>
            )}

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/5 px-4 py-3 text-sm text-red-300">
                Couldn&rsquo;t load your games: {error}
                <button
                  onClick={() => user && void load(user.id)}
                  className="ml-2 font-semibold underline underline-offset-2"
                >
                  Retry
                </button>
              </div>
            )}

            {profileTab === "stats" && (
              <>
                <DailyStreak />
                <AchievementsPanel />
                {games === null && !error ? (
                  <p className="py-10 text-center text-sm text-neutral-500">Loading your games&hellip;</p>
                ) : (games ?? []).length === 0 ? (
                  <div className="flex flex-col items-center gap-4 rounded-2xl border border-neutral-800 bg-neutral-900/40 py-14 text-center">
                    <p className="text-lg font-bold text-white">No games yet</p>
                    <p className="max-w-xs text-sm text-neutral-500">
                      Finish a series and it&rsquo;ll show up here automatically.
                    </p>
                    <Link
                      href="/"
                      className="rounded-xl bg-amber-500 px-5 py-2.5 font-bold text-black transition hover:bg-amber-400"
                    >
                      Draft a squad
                    </Link>
                  </div>
                ) : (
                  <>
                    {pvpRatings.length > 0 && (
                      <section className="flex flex-col gap-2.5">
                        <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
                          Ratings by mode
                        </h2>
                        <ModeRatings ratings={pvpRatings} />
                      </section>
                    )}

                    {/* CPU vs GMs toggle */}
                    <div
                      role="tablist"
                      aria-label="Record"
                      className="flex gap-1 self-start rounded-xl border border-neutral-800 bg-[#0d0d0d] p-1"
                    >
                      <button
                        role="tab"
                        aria-selected={statsTab === "cpu"}
                        onClick={() => setStatsTab("cpu")}
                        className={`min-h-9 rounded-lg px-4 text-sm font-semibold transition ${statsTab === "cpu" ? "bg-amber-500 text-neutral-950" : "text-neutral-400 hover:text-white"}`}
                      >
                        vs CPU
                      </button>
                      <button
                        role="tab"
                        aria-selected={statsTab === "pvp"}
                        onClick={() => setStatsTab("pvp")}
                        className={`min-h-9 rounded-lg px-4 text-sm font-semibold transition ${statsTab === "pvp" ? "bg-amber-500 text-neutral-950" : "text-neutral-400 hover:text-white"}`}
                      >
                        vs GMs
                      </button>
                    </div>

                    {statsTab === "cpu" && cpuLevels.length > 0 && (
                      <div role="group" aria-label="CPU level" className="-mt-3 flex flex-wrap gap-1.5">
                        {["all", ...cpuLevels].map((t) => (
                          <button
                            key={t}
                            onClick={() => setCpuLevel(t)}
                            aria-pressed={cpuLevel === t}
                            className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition ${
                              cpuLevel === t
                                ? "border-amber-500 bg-amber-500/15 text-amber-300"
                                : "border-neutral-800 text-neutral-400 hover:border-neutral-600 hover:text-white"
                            }`}
                          >
                            {t === "all" ? "All levels" : DIFFICULTY_LABELS[t]}
                          </button>
                        ))}
                      </div>
                    )}

                    <section className="-mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <StatTile label="Record" value={`${stats.wins}-${stats.losses}`} sub={`${stats.winPct}% wins`} />
                      <StatTile
                        label="Current Streak"
                        value={`${stats.streak.type === "win" ? "W" : "L"}${stats.streak.count}`}
                        sub={stats.streak.type === "win" ? "wins in a row" : "losses in a row"}
                      />
                      <StatTile label="Avg Team Rating" value={stats.avgTeamRating.toFixed(1)} sub="across all games" />
                      <StatTile
                        label="Best Team"
                        value={stats.bestTeam ? stats.bestTeam.avgRating.toFixed(1) : "—"}
                        sub={stats.bestTeam ? stats.bestTeam.categoryName : undefined}
                      />
                    </section>

                    <section className="rounded-[18px] border border-neutral-800 bg-[#121212] p-4 sm:p-[18px]">
                      <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">By pool</h2>
                      <ul className="flex flex-col">
                        {(showAllCategories ? stats.byCategory : stats.byCategory.slice(0, LIST_CAP)).map((rec) => (
                          <li
                            key={rec.category}
                            className="flex min-h-11 items-center justify-between border-b border-neutral-900 last:border-0"
                          >
                            <span className="flex min-w-0 flex-1">
                              <PoolLabel
                                id={rec.category}
                                name={rec.name}
                                className="text-sm font-semibold text-white"
                              />
                            </span>
                            <span className="w-12 shrink-0 text-right font-mono text-sm text-neutral-300">
                              {rec.wins}&ndash;{rec.losses}
                            </span>
                            <span className="w-14 shrink-0 text-right font-mono text-sm text-neutral-400">
                              {rec.winPct}%
                            </span>
                          </li>
                        ))}
                      </ul>
                      {stats.byCategory.length > LIST_CAP && (
                        <button
                          onClick={() => setShowAllCategories((v) => !v)}
                          className="mt-2 text-xs font-semibold text-neutral-500 hover:text-amber-400 transition"
                        >
                          {showAllCategories ? "Show less" : `Show all ${stats.byCategory.length}`}
                        </button>
                      )}
                    </section>

                    {(pvpGames.length > 0 || pvpRatings.length > 0) && (
                      <section className="rounded-[18px] border border-neutral-800 bg-[#121212] p-4 sm:p-[18px]">
                        <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
                          Head-to-head
                        </h2>
                        <ul className="flex flex-col gap-2">
                          {(showAllH2H ? headToHead : headToHead.slice(0, LIST_CAP)).map((rec) => (
                            <li
                              key={rec.name}
                              className="flex min-h-11 items-center justify-between border-b border-neutral-900 last:border-0"
                            >
                              <span className="text-sm font-semibold text-white">vs {rec.name}</span>
                              <span className="font-mono text-sm text-neutral-300">
                                {rec.wins}-{rec.losses}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {headToHead.length > LIST_CAP && (
                          <button
                            onClick={() => setShowAllH2H((v) => !v)}
                            className="mt-2 text-xs font-semibold text-neutral-500 hover:text-amber-400 transition"
                          >
                            {showAllH2H ? "Show less" : `Show all ${headToHead.length}`}
                          </button>
                        )}
                      </section>
                    )}
                  </>
                )}
              </>
            )}

            {profileTab === "history" &&
              (games === null && !error ? (
                <p className="py-10 text-center text-sm text-neutral-500">Loading your games&hellip;</p>
              ) : (games ?? []).length === 0 ? (
                <p className="py-10 text-center text-sm text-neutral-500">
                  No games yet. Play a draft to see your history here.
                </p>
              ) : (
                <section>
                  <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
                    Game history
                    <span className="ml-2 font-normal normal-case tracking-normal text-neutral-400">
                      tap to see the lineups
                    </span>
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {(games ?? []).slice(0, showAllGames ? undefined : 20).map((game) => (
                      <SavedGameCard key={game.id} game={game} />
                    ))}
                  </ul>
                  {(games ?? []).length > 20 && (
                    <button
                      onClick={() => setShowAllGames((v) => !v)}
                      className="mt-2 text-xs font-semibold text-neutral-500 hover:text-amber-400 transition"
                    >
                      {showAllGames ? "Show less" : `Show all ${(games ?? []).length}`}
                    </button>
                  )}
                </section>
              ))}

            {/* Account setting, independent of the tabs */}
            <NotificationPrefs />
            <DeleteAccount />

            <Link href="/" className="mx-auto text-sm font-semibold text-neutral-500 transition hover:text-amber-400">
              <Icon name="arrow_back" /> Back to the game
            </Link>
          </>
        )}
      </main>
    </>
  );
}
