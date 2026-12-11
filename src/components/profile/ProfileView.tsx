"use client";

import Icon from "@/components/ui/Icon";
import ModeRatings from "@/components/progression/ModeRatings";
import { useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import CenteredMessage from "@/components/ui/CenteredMessage";
import ChallengeButton from "@/components/results/ChallengeButton";
import FriendButton from "@/components/social/FriendButton";
import GmLabel from "@/components/ui/GmLabel";
import SavedGameCard from "@/components/results/SavedGameCard";
import { useAuth } from "@/hooks/AuthContext";
import { usePublicProfile } from "@/hooks/usePublicProfile";
import { computeProfileStats, isHeadToHead } from "@/domain/simulation/stats";
import { isGroupGameRow } from "@/domain/progression/bestLineups";
import type { GameRecord } from "@/domain/gameRecord";
import { useFriends } from "@/hooks/useFriends";
import HeaderBanner from "@/components/ui/HeaderBanner";
import BestTeams from "./BestTeams";
import { courtInitials } from "@/components/ui/CourtFloor";
import { parseStyle, wornCourt, wornHeader } from "@/domain/progression/cosmetics";

const LIST_CAP = 5;

function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-4 py-3">
      <p className="text-2xs font-semibold uppercase tracking-widest text-neutral-500">{label}</p>
      <p className="mt-1 font-mono text-2xl font-extrabold text-brand-400">{value}</p>
      {sub && <p className="text-2xs text-neutral-500">{sub}</p>}
    </div>
  );
}

/**
 * A player's public profile: name, title, record, ratings and recent games.
 * Shown at /profile/<id> and /u/<username>.
 */
/** Played against other GMs: head to head, or a group game's series. */
const vsGms = (g: GameRecord) => isHeadToHead(g) || isGroupGameRow(g);

export default function ProfileView({ userId }: { userId: string }) {
  // A new profile starts at the top of the page.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [userId]);
  const { user } = useAuth();
  const loaded = usePublicProfile(userId);
  const data = loaded.status === "done" ? loaded.data : null;
  const profile = data?.profile ?? null;
  const games = data?.games ?? null;
  const pvpRatings = data?.ratings ?? [];

  const isOwnProfile = user?.id === userId;
  const { statusWith } = useFriends();
  const isFriend = !isOwnProfile && statusWith(userId).status === "accepted";

  // A player with a username has a cleaner link: show it without reloading.
  const username = profile?.username;
  useLayoutEffect(() => {
    if (username && window.location.pathname.startsWith("/profile/")) {
      window.history.replaceState(null, "", `/u/${username}`);
    }
  }, [username]);

  // Every game against the CPU, in any mode (as the home page's Featured GM counts them); against
  // other GMs: head to head, and the series of group games.
  const cpuGames = useMemo(() => (games ?? []).filter((g) => !vsGms(g)), [games]);
  const pvpGames = useMemo(() => (games ?? []).filter(vsGms), [games]);
  const cpuStats = useMemo(() => computeProfileStats(cpuGames), [cpuGames]);
  const pvpStats = useMemo(() => computeProfileStats(pvpGames), [pvpGames]);
  const [statsTab, setStatsTab] = useState<"cpu" | "pvp">("cpu");
  const stats = statsTab === "cpu" ? cpuStats : pvpStats;
  const [showAllGames, setShowAllGames] = useState(false);

  if (loaded.status === "loading") return <CenteredMessage busy>Loading profile…</CenteredMessage>;
  if (loaded.status === "failed") {
    return (
      <CenteredMessage title="Couldn't load this profile">Check your connection and refresh the page.</CenteredMessage>
    );
  }

  if (!profile) {
    return (
      <CenteredMessage
        title="Player not found"
        action={
          <Link href="/" className="font-semibold text-brand-400 hover:text-brand-300">
            <Icon name="arrow_back" /> Back to the game
          </Link>
        }
      />
    );
  }

  const look = parseStyle(profile.avatar_url);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1120px] flex-col gap-7 px-4 pb-16 pt-6 sm:px-6">
      <HeaderBanner
        header={wornHeader(look)}
        faded
        className={`flex flex-wrap items-center gap-x-5 gap-y-3 ${look.header ? "px-5 py-6 sm:px-7" : ""}`}
      >
        {/* Picture beside the name, even on a phone; the buttons wrap below. */}
        <div className="flex min-w-0 flex-1 basis-full items-center gap-4 sm:basis-auto sm:gap-5">
          <Avatar name={profile.display_name} url={profile.avatar_url} size={76} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h1 className="text-[30px] font-extrabold tracking-tight text-white sm:text-[34px]">
              <GmLabel name={profile.display_name} style={profile.avatar_url} />
            </h1>
            {profile.gm_title && (
              <div>
                <p className="text-base font-bold text-brand-200">&ldquo;{profile.gm_title}&rdquo;</p>
                {profile.gm_title_reason &&
                  (profile.gm_title_reason as string).length < 80 &&
                  !/keeping to|distinctive|1-3 words|actually,/i.test(profile.gm_title_reason as string) && (
                    <p className="text-3xs italic text-neutral-600">{profile.gm_title_reason}</p>
                  )}
              </div>
            )}
            <p className="text-sm text-neutral-500">
              {cpuGames.length === 1 ? "1 game vs CPU" : `${cpuGames.length} games vs CPU`}
              {pvpGames.length > 0 && ` · ${pvpGames.length} vs GMs`}
            </p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {isFriend && <ChallengeButton targetId={userId} size="md" />}
          {!isOwnProfile && <FriendButton targetId={userId} />}
          {isOwnProfile && (
            <div className="flex flex-col items-end gap-1">
              <Link href="/profile" className="text-xs font-semibold text-brand-400 hover:text-brand-300">
                Edit profile <Icon name="arrow_forward" />
              </Link>
              <Link href="/shop" className="text-xs font-semibold text-brand-400 hover:text-brand-300">
                Shop <Icon name="arrow_forward" />
              </Link>
            </div>
          )}
        </div>
      </HeaderBanner>

      <BestTeams
        court={wornCourt(look)}
        initials={courtInitials(profile.display_name)}
        games={games ?? []}
        userId={userId}
      />

      {(games ?? []).length === 0 ? (
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 py-14 text-center">
          <p className="text-lg font-bold text-white">No games yet</p>
        </div>
      ) : (
        <>
          {/* Stats tab toggle */}
          <div className="flex gap-1 rounded-lg bg-neutral-900 p-0.5 self-start">
            <button
              onClick={() => setStatsTab("cpu")}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition ${
                statsTab === "cpu" ? "bg-brand-500 text-black" : "text-neutral-500 hover:text-white"
              }`}
            >
              vs CPU
            </button>
            <button
              onClick={() => setStatsTab("pvp")}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition ${
                statsTab === "pvp" ? "bg-brand-500 text-black" : "text-neutral-500 hover:text-white"
              }`}
            >
              vs GMs
            </button>
          </div>

          <section className="-mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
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

          {pvpRatings.length > 0 && (
            <section>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Ratings by mode</h2>
              <ModeRatings ratings={pvpRatings} />
            </section>
          )}

          <section>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Recent games</h2>
            <ul className="flex flex-col gap-2">
              {(games ?? []).slice(0, showAllGames ? undefined : LIST_CAP).map((game) => (
                <SavedGameCard key={game.id} game={game} />
              ))}
            </ul>
            {(games ?? []).length > LIST_CAP && (
              <button
                onClick={() => setShowAllGames((v) => !v)}
                className="mt-2 text-xs font-semibold text-neutral-500 hover:text-brand-400 transition"
              >
                {showAllGames ? "Show less" : `Show all ${(games ?? []).length}`}
              </button>
            )}
          </section>
        </>
      )}

      <Link href="/" className="mx-auto text-sm font-semibold text-neutral-500 transition hover:text-brand-400">
        <Icon name="arrow_back" /> Back to the game
      </Link>
    </main>
  );
}
