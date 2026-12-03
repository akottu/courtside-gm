"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SiteHeader from "@/components/site/SiteHeader";
import GridBoard from "@/components/modes/GridBoard";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { GRID_GUESSES } from "@/domain/modes/startingGrid";

export default function GridPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GridInner />
    </Suspense>
  );
}

/** Starting Five Grid (src/domain/modes/startingGrid): today's grid, or ?practice=1. */
function GridInner() {
  const practice = useSearchParams().get("practice") === "1";
  const tab = (on: boolean) =>
    `flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition ${
      on
        ? "border-brand-500 bg-brand-selected text-brand-400"
        : "border-neutral-800 text-neutral-300 hover:border-neutral-600"
    }`;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-6">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">Puzzle</p>
          <h1 className="text-2xl font-extrabold text-white">Starting Five Grid</h1>
          <p className="text-sm text-neutral-400">
            Name a player who&apos;s in both the row&apos;s pool and the column&apos;s for every square. {GRID_GUESSES}{" "}
            guesses, and each player only once.
          </p>
        </div>
        <nav className="flex gap-2" aria-label="Grid">
          <Link href="/grid" className={tab(!practice)} aria-current={!practice ? "page" : undefined}>
            Today&apos;s grid
          </Link>
          <Link href="/grid?practice=1" className={tab(practice)} aria-current={practice ? "page" : undefined}>
            Practice
          </Link>
        </nav>
        <GridBoard key={practice ? "practice" : "daily"} daily={!practice} />
      </main>
    </>
  );
}
