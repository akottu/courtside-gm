"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import AchievementsPanel from "@/components/AchievementsPanel";
import AvatarPicker from "@/components/AvatarPicker";
import CollectionBook from "@/components/CollectionBook";
import DailyStreak from "@/components/DailyStreak";
import FriendsLeaderboard from "@/components/FriendsLeaderboard";
import FriendsList from "@/components/FriendsList";
import GmLabel from "@/components/GmLabel";
import NotificationPrefs from "@/components/NotificationPrefs";
import PoolUnlockProgress from "@/components/PoolUnlockProgress";
import SavedGameCard from "@/components/SavedGameCard";
import SiteHeader from "@/components/SiteHeader";
import GmName from "@/components/play/GmName";
import { useAuth } from "@/lib/AuthContext";

import { fetchUserGames, type GameRecord } from "@/lib/gameRecords";
import { computeProfileStats } from "@/lib/stats";
import { supabase } from "@/lib/supabase";

const LIST_CAP = 5;

function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">{label}</p>
      <p className="mt-1 font-mono text-2xl font-extrabold text-amber-400">{value}</p>
      {sub && <p className="text-[11px] text-neutral-500">{sub}</p>}
    </div>
  );
}

export default function ProfilePage() {
  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);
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
    const { data: profile } = await supabase.from("profiles").select("gm_title, gm_title_reason").eq("id", userId).single();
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
  const cpuGames = useMemo(() => (games ?? []).filter((g) => !g.mode || g.mode === "cpu"), [games]);
  const pvpGames = useMemo(() => (games ?? []).filter((g) => g.mode === "pvp_async" || g.mode === "pvp_live"), [games]);
  const stats = useMemo(() => computeProfileStats(cpuGames), [cpuGames]);
  const [pvpRatings, setPvpRatings] = useState<{ format: string; rating: number; wins: number; losses: number }[]>([]);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllH2H, setShowAllH2H] = useState(false);
  const [showAllGames, setShowAllGames] = useState(false);

  useEffect(() => {
    if (!supabase || !user) return;
    void supabase
      .from("ratings")
      .select("format, rating, wins, losses")
      .eq("user_id", user.id)
      .then(({ data }) => setPvpRatings((data ?? []) as { format: string; rating: number; wins: number; losses: number }[]));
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
          This build has no Supabase credentials configured, so games aren&rsquo;t being saved. The game against the
          CPU still works.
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
      <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-8 px-4 py-8">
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
            <div className="flex items-center gap-4">
              <Avatar name={displayName} url={avatarUrl} size={56} />
              <div className="min-w-0">
                <h1 className="text-2xl font-extrabold text-white">
                  <GmLabel name={displayName ?? "GM"} style={avatarUrl} />
                </h1>
                {gmTitle && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">{gmTitle}</p>
                    {gmTitleReason && (
                      <p className="text-[11px] italic text-neutral-600">{gmTitleReason}</p>
                    )}
                  </div>
                )}
                <p className="text-sm text-neutral-500">
                  {stats.gamesPlayed === 1 ? "1 game vs CPU" : `${stats.gamesPlayed} games vs CPU`}
                  {pvpGames.length > 0 && ` · ${pvpGames.length} head-to-head`}
                </p>
                {profile?.username && (
                  <p className="text-xs text-neutral-600">courtsidegm.com/u/<span className="text-neutral-400">{profile.username}</span></p>
                )}
              </div>
            </div>
            <div className="-mt-4 flex flex-col items-start gap-2 text-left [&>div]:text-left">
              <GmName prompt="Your GM name is" />
              <AvatarPicker />
            </div>

            <FriendsList />

            <FriendsLeaderboard />

            <NotificationPrefs />

            <DailyStreak />

            <CollectionBook />

            <PoolUnlockProgress />

            <AchievementsPanel />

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

            {games === null && !error ? (
              <p className="py-10 text-center text-sm text-neutral-500">Loading your games&hellip;</p>
            ) : (games ?? []).length === 0 ? (
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-neutral-800 bg-neutral-900/40 py-14 text-center">
                <p className="text-lg font-bold text-white">No games yet</p>
                <p className="max-w-xs text-sm text-neutral-500">
                  Finish a 7-game series and it&rsquo;ll show up here automatically.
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
                <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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

                <section>
                  <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-amber-400">
                    By Game Type
                    <span className="ml-2 font-normal normal-case tracking-normal text-neutral-600">vs CPU</span>
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {(showAllCategories ? stats.byCategory : stats.byCategory.slice(0, LIST_CAP)).map((rec) => (
                      <li
                        key={rec.category}
                        className="flex items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-2.5"
                      >
                        <span className="text-sm font-semibold text-white">{rec.name}</span>
                        <span className="flex items-center gap-4 font-mono text-sm text-neutral-300">
                          <span className="hidden text-xs text-neutral-500 sm:inline">
                            best team {rec.bestRating.toFixed(1)}
                          </span>
                          <span>
                            {rec.wins}-{rec.losses}
                            <span className="ml-2 text-neutral-500">{rec.winPct}%</span>
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  {stats.byCategory.length > LIST_CAP && (
                    <button onClick={() => setShowAllCategories((v) => !v)} className="mt-2 text-xs font-semibold text-neutral-500 hover:text-amber-400 transition">
                      {showAllCategories ? "Show less" : `Show all ${stats.byCategory.length}`}
                    </button>
                  )}
                </section>

                {(pvpGames.length > 0 || pvpRatings.length > 0) && (
                  <section>
                    <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-amber-400">
                      Head-to-Head
                    </h2>
                    {pvpRatings.length > 0 && (
                      <div className="mb-3 grid grid-cols-2 gap-3">
                        {pvpRatings.map((r) => (
                          <StatTile
                            key={r.format}
                            label={r.format === "sealed" ? "Sealed list rating" : r.format === "rounds" ? "Round-by-round rating" : r.format === "group" ? "Group rating" : `${r.format} rating`}
                            value={String(r.rating)}
                            sub={`${r.wins}-${r.losses}`}
                          />
                        ))}
                      </div>
                    )}
                    <ul className="flex flex-col gap-2">
                      {(showAllH2H ? headToHead : headToHead.slice(0, LIST_CAP)).map((rec) => (
                        <li
                          key={rec.name}
                          className="flex items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-2.5"
                        >
                          <span className="text-sm font-semibold text-white">vs {rec.name}</span>
                          <span className="font-mono text-sm text-neutral-300">
                            {rec.wins}-{rec.losses}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {headToHead.length > LIST_CAP && (
                      <button onClick={() => setShowAllH2H((v) => !v)} className="mt-2 text-xs font-semibold text-neutral-500 hover:text-amber-400 transition">
                        {showAllH2H ? "Show less" : `Show all ${headToHead.length}`}
                      </button>
                    )}
                  </section>
                )}

                <section>
                  <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-amber-400">
                    Recent Games
                    <span className="ml-2 font-normal normal-case tracking-normal text-neutral-600">
                      tap to see the lineups
                    </span>
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {(games ?? []).slice(0, showAllGames ? undefined : LIST_CAP).map((game) => (
                      <SavedGameCard key={game.id} game={game} />
                    ))}
                  </ul>
                  {(games ?? []).length > LIST_CAP && (
                    <button onClick={() => setShowAllGames((v) => !v)} className="mt-2 text-xs font-semibold text-neutral-500 hover:text-amber-400 transition">
                      {showAllGames ? "Show less" : `Show all ${(games ?? []).length}`}
                    </button>
                  )}
                </section>
              </>
            )}

            <Link href="/" className="mx-auto text-sm font-semibold text-neutral-500 transition hover:text-amber-400">
              &larr; Back to the game
            </Link>
          </>
        )}
      </main>
    </>
  );
}
