"use client";

import { useState } from "react";
import Link from "next/link";
import Leaderboard from "@/components/Leaderboard";
import PageHeading from "@/components/play/PageHeading";
import SiteHeader from "@/components/SiteHeader";
import { CATEGORIES } from "@/lib/categories";
import { THEMES } from "@/lib/dailyThemes";

type Difficulty = "all" | "stars";

const LEGEND_POOLS = ["hall-of-fame", "all-stars", "champions", "nba-75", "international", "retired-jerseys"];

export default function CpuPage() {
  const [difficulty, setDifficulty] = useState<Difficulty>("all");
  const starsParam = difficulty === "stars" ? "&stars=1" : "";

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-8 px-5 py-10">
        <PageHeading title="vs CPU" subtitle="Pick a player pool and start bidding. No sign-in needed." />

        <div className="flex w-full items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-white">Player pool</p>
            <p className="text-[11px] text-neutral-500">
              {difficulty === "stars"
                ? "Only well-known players rated 80+"
                : "All players including deep cuts"}
            </p>
          </div>
          <div className="flex gap-1 rounded-lg bg-neutral-800 p-0.5">
            {([["all", "All"], ["stars", "Stars Only"]] as [Difficulty, string][]).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setDifficulty(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  difficulty === val
                    ? "bg-amber-500 text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Modern Day — featured at top */}
        <Link
          href={`/draft?category=modern-day${starsParam}`}
          className="group flex w-full flex-col items-center rounded-2xl border border-amber-500/30 bg-amber-500/5 px-5 py-4 text-center transition hover:border-amber-500 hover:bg-amber-500/10"
        >
          <span className="text-lg font-bold text-amber-400 group-hover:text-amber-300">Modern Day</span>
          <span className="text-sm text-neutral-500">Today&rsquo;s players, rated at their current ability</span>
        </Link>

        {/* Legends section */}
        <div className="w-full">
          <h2 className="mb-3 text-center text-xs font-bold uppercase tracking-widest text-neutral-500">Legends</h2>
          <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
            <Link
              href={`/draft?category=legends${starsParam}`}
              className="group col-span-2 flex flex-col items-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3 text-center transition hover:border-amber-500 hover:bg-neutral-900 sm:col-span-3"
            >
              <span className="text-sm font-bold text-white group-hover:text-amber-400">All Legends</span>
              <span className="text-[11px] text-neutral-500">Every legends pool combined — the biggest talent pool</span>
            </Link>
            {CATEGORIES.filter((c) => LEGEND_POOLS.includes(c.id)).map((cat) => (
              <Link
                key={cat.id}
                href={`/draft?category=${cat.id}${starsParam}`}
                className="group flex flex-col items-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900"
              >
                <span className="text-sm font-bold text-white group-hover:text-amber-400">{cat.name}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* By Decade section */}
        <div className="w-full">
          <h2 className="mb-3 text-center text-xs font-bold uppercase tracking-widest text-neutral-500">By Decade</h2>
          <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
            <Link
              href={`/draft?category=all-decades${starsParam}`}
              className="group col-span-2 flex flex-col items-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3 text-center transition hover:border-amber-500 hover:bg-neutral-900 sm:col-span-3"
            >
              <span className="text-sm font-bold text-white group-hover:text-amber-400">All-Decades</span>
              <span className="text-[11px] text-neutral-500">The entire player pool — anyone, from any era</span>
            </Link>
            {THEMES.filter((t) => t.id.endsWith("-stars") && t.id.match(/^\d/) && t.id !== "1960s-stars").map((theme) => (
              <Link
                key={theme.id}
                href={`/draft?category=${theme.id}${starsParam}`}
                className="group flex flex-col items-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3 text-center transition hover:border-amber-500 hover:bg-neutral-900"
              >
                <span className="text-xl">{theme.emoji}</span>
                <span className="text-sm font-bold text-white group-hover:text-amber-400">{theme.name}</span>
              </Link>
            ))}
          </div>
        </div>
        <Leaderboard />
      </main>
    </>
  );
}
