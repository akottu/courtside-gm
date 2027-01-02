"use client";

import Title from "@/components/kit/Title";
import Eyebrow from "@/components/kit/Eyebrow";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { FRIEND_HREF } from "@/domain/modes/catalog";
import CenteredMessage from "@/components/ui/CenteredMessage";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { useAuth } from "@/hooks/AuthContext";
import { categoryName } from "@/domain/simulation/stats";
import playersData from "@/content/players.json";
import type { Player } from "@/domain/types";
import { jerseyNumber } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";

const ALL_PLAYERS = playersData as Player[];
const playerMap = new Map(ALL_PLAYERS.map((p) => [p.id, p]));

interface Props {
  params: Record<string, string>;
}

export default function SharePageClient({ params }: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const [redirected, setRedirected] = useState(false);

  const kind = params.k ?? "";
  const groupId = params.g;
  const matchId = params.m;
  const challenge = kind === "challenge";

  // Signed-in users go straight to the game page
  useEffect(() => {
    if (!user || redirected) return;
    if (groupId) {
      setRedirected(true);
      router.replace(`/group/${groupId}`);
    } else if (matchId) {
      setRedirected(true);
      router.replace(`/match/${matchId}`);
    }
  }, [user, redirected, groupId, matchId, router]);

  // Don't flash the share page if we're about to redirect
  if (redirected) {
    return <CenteredMessage busy>Loading game…</CenteredMessage>;
  }

  // For "result" kind, show actual lineup and result details
  if (kind === "result") {
    const won = params.w === "1";
    const score = params.s ?? "?";
    const opponent = params.o ?? "CPU";
    const category = params.c ?? "";
    const lineupIds = (params.p ?? "").split(",").map(Number).filter(Boolean);
    const lineup = lineupIds.map((id) => playerMap.get(id)).filter(Boolean) as Player[];
    const catLabel = categoryName(category);

    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10 text-center">
        <div className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/40 p-6">
          <Eyebrow className="text-brand-400">
            {catLabel} &middot; vs {opponent}
          </Eyebrow>
          <p className={`mt-2 text-4xl font-title font-extrabold ${won ? "text-emerald-400" : "text-red-400"}`}>
            {won ? "Won" : "Lost"} {score}
          </p>
          {lineup.length > 0 && (
            <div className="mt-4 grid grid-cols-5 gap-2">
              {lineup.map((p) => (
                <div key={p.id} className="flex flex-col items-center gap-1">
                  <PlayerSilhouette
                    teams={p.teams}
                    season={kitSeason(p)}
                    number={jerseyNumber(p)}
                    name={p.name}
                    className="h-14 w-14"
                  />
                  <span className="text-3xs text-neutral-400">{p.name.split(" ").slice(-1)[0]}</span>
                  <span className="text-3xs font-bold text-brand-400">{p.rating}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <h2 className="text-xl font-bold text-white">Think you can beat that?</h2>
        <p className="text-sm text-neutral-400">
          Courtside GM is a blind-bid NBA draft. $25, five roster slots, then your lineup plays a 7-game series.
        </p>
        <div className="flex w-full max-w-sm flex-col gap-2">
          <Link
            href="/play/cpu"
            className="rounded-xl bg-brand-500 py-3 font-bold text-black transition hover:bg-brand-400"
          >
            Play now, free
          </Link>
          <Link
            href={FRIEND_HREF}
            className="rounded-xl border border-neutral-700 bg-neutral-800 py-3 font-bold text-neutral-300 transition hover:bg-neutral-700"
          >
            Challenge a friend
          </Link>
        </div>
      </main>
    );
  }

  // Default share page for other kinds (challenge, group-final, etc.)
  const ogUrl = `/share/og?${new URLSearchParams(params).toString()}`;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10 text-center">
      {/* Already a 1200×630 PNG made for this result (/share/og): the optimizer would only redo it. */}
      <Image
        src={ogUrl}
        alt="This result's share card"
        width={1200}
        height={630}
        priority
        unoptimized
        className="w-full rounded-2xl border border-neutral-800"
      />
      <Title size="message" className="text-white">
        Think you can beat that?
      </Title>
      <p className="text-sm text-neutral-400">
        Courtside GM is a blind-bid NBA draft. $25, five roster slots, then your lineup plays a 7-game series.
      </p>
      <div className="flex w-full max-w-sm flex-col gap-2">
        <Link
          href={challenge ? "/" : "/play/cpu"}
          className="rounded-xl bg-brand-500 py-3 font-bold text-black transition hover:bg-brand-400"
        >
          {challenge ? "Play this week's challenge" : "Play now, free"}
        </Link>
        <Link
          href={FRIEND_HREF}
          className="rounded-xl border border-neutral-700 bg-neutral-800 py-3 font-bold text-neutral-300 transition hover:bg-neutral-700"
        >
          Challenge a friend
        </Link>
      </div>
    </main>
  );
}
