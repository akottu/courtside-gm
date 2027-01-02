"use client";

import Title from "@/components/kit/Title";
import Eyebrow from "@/components/kit/Eyebrow";
import GameInfoButtons from "@/components/play/GameInfoButtons";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SiteHeader from "@/components/site/SiteHeader";
import HigherLowerBoard from "@/components/modes/HigherLowerBoard";
import PageSkeleton from "@/components/ui/PageSkeleton";

export default function HigherLowerPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HigherLowerInner />
    </Suspense>
  );
}

/** Higher or Lower (src/domain/modes/higherLower): today's run by default, ?endless=1 for endless. */
function HigherLowerInner() {
  const endless = useSearchParams().get("endless") === "1";
  const tab = (on: boolean) =>
    `flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition ${
      on
        ? "border-violet-400 bg-violet-400/10 text-violet-300"
        : "border-neutral-800 text-neutral-300 hover:border-neutral-600"
    }`;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6">
        {/* Rules only: a list of the pool's ratings would give the game away. */}
        <GameInfoButtons mode="higher-lower" className="-mb-3" />
        <div className="flex flex-col gap-1">
          <Eyebrow className="text-violet-300">Puzzle</Eyebrow>
          <Title size="message" className="text-white">
            Higher or Lower
          </Title>
          <p className="text-sm text-neutral-400">
            Is the next player rated higher or lower? One wrong guess ends the run, and the ratings get closer the
            longer you go. Arrow keys work too.
          </p>
        </div>
        <nav className="flex gap-2" aria-label="Run">
          <Link href="/higher-lower" className={tab(!endless)} aria-current={!endless ? "page" : undefined}>
            Today&apos;s run
          </Link>
          <Link href="/higher-lower?endless=1" className={tab(endless)} aria-current={endless ? "page" : undefined}>
            Endless
          </Link>
        </nav>
        <HigherLowerBoard key={endless ? "endless" : "daily"} daily={!endless} />
      </main>
    </>
  );
}
