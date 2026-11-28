"use client";

import Icon from "@/components/ui/Icon";
import ModeRatings from "@/components/progression/ModeRatings";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import ChallengeButton from "@/components/results/ChallengeButton";
import FriendButton from "@/components/social/FriendButton";
import GmLabel from "@/components/ui/GmLabel";
import SavedGameCard from "@/components/results/SavedGameCard";
import SiteHeader from "@/components/site/SiteHeader";
import { useAuth } from "@/hooks/AuthContext";
import { fetchUserGames } from "@/data/gameRecords";
import { type GameRecord } from "@/domain/gameRecord";
import { computeProfileStats } from "@/domain/simulation/stats";
import { supabase } from "@/data/supabase";
import { useFriends } from "@/hooks/useFriends";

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

interface ProfileData {
  id: string;
  display_name: string;
  avatar_url: string | null;
  username: string | null;
  gm_title: string | null;
  gm_title_reason: string | null;
}

export default function PublicProfilePage({ params }: { params: { id: string } }) {
  // Scroll to top on navigation
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [params.id]);
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [games, setGames] = useState<GameRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // If this is the current user's own profile, redirect to /profile
  const isOwnProfile = user?.id === params.id;
  const { statusWith } = useFriends();
  const isFriend = !isOwnProfile && statusWith(params.id).status === "accepted";

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    async function load() {
      setLoading(true);
      setError(null);

      // Fetch profile
      const { data: profileData, error: profileError } = await supabase!
        .from("profiles")
        .select("id, display_name, avatar_url, username, gm_title, gm_title_reason")
        .eq("id", params.id)
        .maybeSingle();

      if (profileError || !profileData) {
        setError("Player not found");
        setLoading(false);
        return;
      }

      // If this user has a username, redirect to the clean /u/ URL
      const pd = profileData as ProfileData;
      if (pd.username && window.location.pathname.startsWith("/profile/")) {
        window.history.replaceState(null, "", `/u/${pd.username}`);
      }

      setProfile(pd);

      // Fetch their games
      const result = await fetchUserGames(supabase!, params.id);
      if (result.ok) setGames(result.games);

      setLoading(false);
    }

    void load();
  }, [params.id]);

  const cpuGames = useMemo(() => (games ?? []).filter((g) => !g.mode || g.mode === "cpu"), [games]);
  const pvpGames = useMemo(() => (games ?? []).filter((g) => g.mode === "pvp_async" || g.mode === "pvp_live"), [games]);
  const cpuStats = useMemo(() => computeProfileStats(cpuGames), [cpuGames]);
  const pvpStats = useMemo(() => computeProfileStats(pvpGames), [pvpGames]);
  const [statsTab, setStatsTab] = useState<"cpu" | "pvp">("cpu");
  const stats = statsTab === "cpu" ? cpuStats : pvpStats;
  const [pvpRatings, setPvpRatings] = useState<{ format: string; rating: number; wins: number; losses: number }[]>([]);
  const [showAllGames, setShowAllGames] = useState(false);

  useEffect(() => {
    if (!supabase || !profile) return;
    void supabase
      .from("ratings")
      .select("format, rating, wins, losses")
      .eq("user_id", params.id)
      .then(({ data }) =>
        setPvpRatings((data ?? []) as { format: string; rating: number; wins: number; losses: number }[]),
      );
  }, [profile, params.id]);

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-4xl items-center justify-center">
          <p className="text-sm text-neutral-500">Loading profile…</p>
        </main>
      </>
    );
  }

  if (error || !profile) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center gap-4 text-center">
          <p className="text-lg font-bold text-white">Player not found</p>
          <Link href="/" className="font-semibold text-amber-400 hover:text-amber-300">
            <Icon name="arrow_back" /> Back to the game
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen w-full max-w-[1120px] flex-col gap-7 px-4 pb-16 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={profile.display_name} url={profile.avatar_url} size={88} />
          <div className="min-w-0">
            <h1 className="text-[30px] font-extrabold tracking-tight text-white sm:text-[34px]">
              <GmLabel name={profile.display_name} style={profile.avatar_url} />
            </h1>
            {profile.gm_title && (
              <div>
                <p className="text-base font-bold text-amber-200">&ldquo;{profile.gm_title}&rdquo;</p>
                {profile.gm_title_reason &&
                  (profile.gm_title_reason as string).length < 80 &&
                  !/keeping to|distinctive|1-3 words|actually,/i.test(profile.gm_title_reason as string) && (
                    <p className="text-[10px] italic text-neutral-600">{profile.gm_title_reason}</p>
                  )}
              </div>
            )}
            <p className="text-sm text-neutral-500">
              {cpuGames.length === 1 ? "1 game vs CPU" : `${cpuGames.length} games vs CPU`}
              {pvpGames.length > 0 && ` · ${pvpGames.length} head-to-head`}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {isFriend && <ChallengeButton targetId={params.id} size="md" />}
            {!isOwnProfile && <FriendButton targetId={params.id} />}
            {isOwnProfile && (
              <Link href="/profile" className="text-xs font-semibold text-amber-400 hover:text-amber-300">
                Edit profile <Icon name="arrow_forward" />
              </Link>
            )}
          </div>
        </div>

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
                  statsTab === "cpu" ? "bg-amber-500 text-black" : "text-neutral-500 hover:text-white"
                }`}
              >
                vs CPU
              </button>
              <button
                onClick={() => setStatsTab("pvp")}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition ${
                  statsTab === "pvp" ? "bg-amber-500 text-black" : "text-neutral-500 hover:text-white"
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
              <StatTile label="Avg Team Rating" value={stats.avgTeamRating.toFixed(1)} sub="across all games" />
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
                  className="mt-2 text-xs font-semibold text-neutral-500 hover:text-amber-400 transition"
                >
                  {showAllGames ? "Show less" : `Show all ${(games ?? []).length}`}
                </button>
              )}
            </section>
          </>
        )}

        <Link href="/" className="mx-auto text-sm font-semibold text-neutral-500 transition hover:text-amber-400">
          <Icon name="arrow_back" /> Back to the game
        </Link>
      </main>
    </>
  );
}
