"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { CPU_TIER_IDS, DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import ModeRatings from "@/components/progression/ModeRatings";
import { useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import CenteredMessage from "@/components/ui/CenteredMessage";
import Avatar from "@/components/ui/Avatar";
import HeaderBanner from "@/components/ui/HeaderBanner";
import { parseStyle, wornHeader } from "@/domain/progression/cosmetics";
import AchievementsPanel from "@/components/progression/AchievementsPanel";
import AvatarPicker from "@/components/profile/AvatarPicker";
import CollectionBook from "@/components/progression/CollectionBook";
import DailyStreak from "@/components/progression/DailyStreak";
import FriendsLeaderboard from "@/components/social/FriendsLeaderboard";
import FriendsList from "@/components/social/FriendsList";
import GmLabel from "@/components/ui/GmLabel";
import NotificationPrefs from "@/components/profile/NotificationPrefs";
import InviteFriends from "@/components/profile/InviteFriends";
import DeleteAccount from "@/components/profile/DeleteAccount";
import ModesTab from "@/components/modes/ModesTab";
import ShopLink from "@/components/shop/ShopLink";
import SavedGameCard from "@/components/results/SavedGameCard";
import GmName from "@/components/play/GmName";
import { useAuth } from "@/hooks/AuthContext";

import { useModeRatings, type ModeRatingRow } from "@/hooks/useModeRatings";
import { useMyGames } from "@/hooks/useMyGames";
import { computeProfileStats, isHeadToHead } from "@/domain/simulation/stats";

const LIST_CAP = 5;
const NO_RATINGS: ModeRatingRow[] = [];

function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[18px] border border-neutral-800 bg-surface px-4 py-3.5">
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
  const look = parseStyle(avatarUrl);
  // Nothing loads until auth has settled on who's signed in.
  const mine = useMyGames(authLoading ? null : (user?.id ?? null));
  const games = mine.status === "done" ? (mine.data?.games ?? null) : null;
  const error = mine.status === "failed" ? mine.error : null;
  const gmTitle = mine.status === "done" ? (mine.data?.gmTitle ?? null) : null;
  const gmTitleReason = mine.status === "done" ? (mine.data?.gmTitleReason ?? null) : null;

  // Every game against the CPU, in any mode (as the home page's Featured GM counts them).
  const allCpuGames = useMemo(() => (games ?? []).filter((g) => !isHeadToHead(g)), [games]);
  // Rated CPU games remember the level played; the record can be narrowed to one level.
  const [cpuLevel, setCpuLevel] = useState<string>("all");
  const cpuLevels = useMemo(() => CPU_TIER_IDS.filter((t) => allCpuGames.some((g) => g.cpu_tier === t)), [allCpuGames]);
  const cpuGames = useMemo(
    () => (cpuLevel === "all" ? allCpuGames : allCpuGames.filter((g) => g.cpu_tier === cpuLevel)),
    [allCpuGames, cpuLevel],
  );
  const pvpGames = useMemo(() => (games ?? []).filter(isHeadToHead), [games]);
  const cpuStats = useMemo(() => computeProfileStats(cpuGames), [cpuGames]);
  const pvpStats = useMemo(() => computeProfileStats(pvpGames), [pvpGames]);
  const [statsTab, setStatsTab] = useState<"cpu" | "pvp">("cpu");
  const stats = statsTab === "cpu" ? cpuStats : pvpStats;
  const pvpRatings = useModeRatings(user?.id ?? null) ?? NO_RATINGS;
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllH2H, setShowAllH2H] = useState(false);
  const [showAllGames, setShowAllGames] = useState(false);
  const [profileTab, setProfileTab] = useState<"stats" | "history" | "friends" | "customize" | "pools" | "modes">(
    "stats",
  );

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
      <CenteredMessage
        title="Profiles are unavailable"
        action={
          <Link href="/" className="font-semibold text-brand-400 hover:text-brand-300">
            Back to the game
          </Link>
        }
      >
        This build has no Supabase credentials configured, so games aren&rsquo;t being saved. The game against the CPU
        still works.
      </CenteredMessage>
    );
  }

  return (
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
            className="rounded-xl bg-brand-500 px-5 py-2.5 font-bold text-black transition hover:bg-brand-400 active:scale-[0.98]"
          >
            Sign in with Google
          </button>
        </div>
      ) : (
        <>
          {/* Your header behind you, as others see it on your public page. */}
          <HeaderBanner
            header={wornHeader(look)}
            className={`flex flex-wrap items-center gap-5 ${look.header ? "px-5 py-6 sm:px-7" : ""}`}
          >
            <Avatar name={displayName} url={avatarUrl} size={88} />
            <div className="min-w-0">
              <h1 className="text-[30px] font-extrabold tracking-tight text-white sm:text-[34px]">
                <GmLabel name={displayName ?? "GM"} style={avatarUrl} />
              </h1>
              {gmTitle && (
                <div>
                  <p className="text-base font-bold text-brand-200">&ldquo;{gmTitle}&rdquo;</p>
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
                <Link
                  href={`/u/${profile.username}`}
                  className="text-xs text-neutral-400 underline-offset-2 hover:text-brand-400 hover:underline"
                  title="View your public profile"
                >
                  courtsidegm.com/u/<span className="text-neutral-200">{profile.username}</span>
                </Link>
              )}
            </div>
          </HeaderBanner>
          {/* Profile tabs */}
          <div role="tablist" aria-label="Profile" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {(["stats", "history", "friends", "customize", "pools", "modes"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={profileTab === t}
                onClick={() => setProfileTab(t)}
                className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition ${
                  profileTab === t
                    ? "border-brand-500 bg-brand-selected text-brand-400"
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
                        : t === "pools"
                          ? "Pools"
                          : "Modes"}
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
              <ShopLink tab="pools" label="Buy pools and see how to earn the rest in the Shop" />
              <CollectionBook />
            </>
          )}

          {profileTab === "modes" && (
            <>
              <ShopLink tab="modes" label="Unlock modes in the Shop" />
              <ModesTab />
            </>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/5 px-4 py-3 text-sm text-red-300">
              Couldn&rsquo;t load your games: {error}
              <button onClick={mine.reload} className="ml-2 font-semibold underline underline-offset-2">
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
                    className="rounded-xl bg-brand-500 px-5 py-2.5 font-bold text-black transition hover:bg-brand-400"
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
                    className="flex gap-1 self-start rounded-xl border border-neutral-800 bg-surface-sunken p-1"
                  >
                    <button
                      role="tab"
                      aria-selected={statsTab === "cpu"}
                      onClick={() => setStatsTab("cpu")}
                      className={`min-h-9 rounded-lg px-4 text-sm font-semibold transition ${statsTab === "cpu" ? "bg-brand-500 text-neutral-950" : "text-neutral-400 hover:text-white"}`}
                    >
                      vs CPU
                    </button>
                    <button
                      role="tab"
                      aria-selected={statsTab === "pvp"}
                      onClick={() => setStatsTab("pvp")}
                      className={`min-h-9 rounded-lg px-4 text-sm font-semibold transition ${statsTab === "pvp" ? "bg-brand-500 text-neutral-950" : "text-neutral-400 hover:text-white"}`}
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
                              ? "border-brand-500 bg-brand-500/15 text-brand-300"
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
                    <StatTile label="Avg Power" value={stats.avgTeamRating.toFixed(1)} sub="across all games" />
                    <StatTile
                      label="Best Team"
                      value={stats.bestTeam ? stats.bestTeam.avgRating.toFixed(1) : "—"}
                      sub={stats.bestTeam ? stats.bestTeam.categoryName : undefined}
                    />
                  </section>

                  <section className="rounded-[18px] border border-neutral-800 bg-surface p-4 sm:p-[18px]">
                    <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">By pool</h2>
                    <ul className="flex flex-col">
                      {(showAllCategories ? stats.byCategory : stats.byCategory.slice(0, LIST_CAP)).map((rec) => (
                        <li
                          key={rec.category}
                          className="flex min-h-11 items-center justify-between border-b border-neutral-900 last:border-0"
                        >
                          <span className="flex min-w-0 flex-1">
                            <PoolLabel id={rec.category} name={rec.name} className="text-sm font-semibold text-white" />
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
                        className="mt-2 text-xs font-semibold text-neutral-500 hover:text-brand-400 transition"
                      >
                        {showAllCategories ? "Show less" : `Show all ${stats.byCategory.length}`}
                      </button>
                    )}
                  </section>

                  {(pvpGames.length > 0 || pvpRatings.length > 0) && (
                    <section className="rounded-[18px] border border-neutral-800 bg-surface p-4 sm:p-[18px]">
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
                          className="mt-2 text-xs font-semibold text-neutral-500 hover:text-brand-400 transition"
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
                    className="mt-2 text-xs font-semibold text-neutral-500 hover:text-brand-400 transition"
                  >
                    {showAllGames ? "Show less" : `Show all ${(games ?? []).length}`}
                  </button>
                )}
              </section>
            ))}

          {/* Account setting, independent of the tabs */}
          <InviteFriends />
          <NotificationPrefs />
          <DeleteAccount />

          <Link href="/" className="mx-auto text-sm font-semibold text-neutral-500 transition hover:text-brand-400">
            <Icon name="arrow_back" /> Back to the game
          </Link>
        </>
      )}
    </main>
  );
}
