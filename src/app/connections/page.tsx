"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SiteHeader from "@/components/site/SiteHeader";
import ConnectionsBoard from "@/components/modes/ConnectionsBoard";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { CONNECTION_MISTAKES } from "@/domain/modes/connections";

export default function ConnectionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ConnectionsInner />
    </Suspense>
  );
}

/** Connections (src/domain/modes/connections): today's puzzle, or ?practice=1. */
function ConnectionsInner() {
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
          <h1 className="text-2xl font-extrabold text-white">Connections</h1>
          <p className="text-sm text-neutral-400">
            Find four groups of four: each group is a pool, like a team&apos;s legends, an era, an honor or a kind of
            player. Pick four and submit; {CONNECTION_MISTAKES} mistakes and it&apos;s over.
          </p>
        </div>
        <nav className="flex gap-2" aria-label="Puzzle">
          <Link href="/connections" className={tab(!practice)} aria-current={!practice ? "page" : undefined}>
            Today&apos;s puzzle
          </Link>
          <Link href="/connections?practice=1" className={tab(practice)} aria-current={practice ? "page" : undefined}>
            Practice
          </Link>
        </nav>
        <ConnectionsBoard key={practice ? "practice" : "daily"} daily={!practice} />
      </main>
    </>
  );
}
