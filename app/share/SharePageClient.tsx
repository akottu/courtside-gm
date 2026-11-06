"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { useAuth } from "@/lib/AuthContext";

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const ogUrl = `/share/og?${new URLSearchParams(params).toString()}`;

  // Don't flash the share page if we're about to redirect
  if (redirected) {
    return (
      <>
        <SiteHeader />
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-neutral-500">Loading game…</p>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ogUrl}
          alt="Courtside GM"
          width={1200}
          height={630}
          className="w-full rounded-2xl border border-neutral-800"
        />
        <h1 className="text-2xl font-extrabold text-white">Think you can beat that?</h1>
        <p className="text-sm text-neutral-400">
          Courtside GM is a blind-bid NBA draft. $25, five roster slots, then your lineup plays a 7-game series.
        </p>
        <div className="flex w-full max-w-sm flex-col gap-2">
          <Link href={challenge ? "/" : "/play/cpu"} className="rounded-xl bg-amber-500 py-3 font-bold text-black transition hover:bg-amber-400">
            {challenge ? "Play this week's challenge" : "Play now, free"}
          </Link>
          <Link href="/play/friends" className="rounded-xl border border-neutral-700 bg-neutral-800 py-3 font-bold text-neutral-300 transition hover:bg-neutral-700">
            Challenge a friend
          </Link>
        </div>
      </main>
    </>
  );
}
