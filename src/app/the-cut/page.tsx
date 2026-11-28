"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/site/SiteHeader";
import Icon from "@/components/ui/Icon";
import { CPU_TIER_COLORS } from "@/components/play/CpuLevelSlider";
import { useAuth } from "@/hooks/AuthContext";
import { CPU_TIER_IDS, DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { groupAction } from "@/hooks/groupClient";

const CUT_COLOR = "#a78bfa";

/**
 * The Cut against CPUs: you and seven CPU GMs, one at each level from Rookie
 * to Legend. Every round all eight draft the same pool against the same CPU;
 * the lowest team score is cut, until one GM is left. The CPU GMs play each
 * round as soon as it opens, so the next round is ready when you finish.
 */
export default function TheCutPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    const result = await groupAction({ op: "cut_vs_cpus", category: null });
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    router.push(`/group/${result.data.id as string}`);
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-16 pt-6">
        <header className="flex flex-col gap-2">
          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: CUT_COLOR }}>
            Last GM standing
          </p>
          <h1 className="flex items-center gap-2 text-3xl font-extrabold text-white">
            <Icon name="content_cut" style={{ color: CUT_COLOR }} /> The Cut
          </h1>
          <p className="text-[15px] leading-relaxed text-neutral-300">
            Eight GMs draft the same pool against the same CPU every round. The lowest team score is cut (tied, more
            money left survives), and the round&apos;s CPU gets tougher as the field shrinks. Seven rounds, one GM left.
            No series: your team score is the whole result.
          </p>
        </header>

        <section
          aria-labelledby="field-h"
          className="flex flex-col gap-3 rounded-[18px] border p-4"
          style={{ borderColor: `${CUT_COLOR}55`, background: "#121212" }}
        >
          <h2 id="field-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
            The field · you and seven CPU GMs
          </h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <li className="rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm font-extrabold text-white">
              You
            </li>
            {CPU_TIER_IDS.map((t) => (
              <li
                key={t}
                className="rounded-xl border border-neutral-800 bg-[#0c0c0c] px-3 py-2 text-sm font-bold"
                style={{ color: CPU_TIER_COLORS[t] }}
              >
                {DIFFICULTY_LABELS[t]}
              </li>
            ))}
          </ul>
          <p className="text-xs text-neutral-500">
            A new random pool every round, the same for all eight. Not rated: only games against people move your rating
            in The Cut.
          </p>
          {!loading && !user ? (
            <button
              onClick={() => void signInWithGoogle()}
              className="min-h-12 rounded-[14px] text-[15px] font-extrabold text-neutral-950 transition hover:brightness-110"
              style={{ background: CUT_COLOR }}
            >
              Sign in to play
            </button>
          ) : (
            <button
              onClick={() => void start()}
              disabled={busy || loading}
              className="min-h-12 rounded-[14px] text-[15px] font-extrabold text-neutral-950 transition hover:brightness-110 disabled:opacity-60"
              style={{ background: CUT_COLOR }}
            >
              {busy ? "Seating the CPUs…" : "Play vs 7 CPUs"}
            </button>
          )}
          {error && <p className="text-sm text-red-400">{error}</p>}
        </section>

        <p className="text-sm text-neutral-400">
          Rather play people?{" "}
          <Link href="/play/friends?mode=gauntlet" className="font-semibold text-amber-400">
            Make a game for friends
          </Link>{" "}
          (any empty seats can be CPUs), or join one on{" "}
          <Link href="/play/online" className="font-semibold text-amber-400">
            Online
          </Link>
          .
        </p>
      </main>
    </>
  );
}
