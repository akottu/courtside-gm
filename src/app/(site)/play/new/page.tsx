import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMeta } from "@/app/_shared/seo";
import NewGame from "@/components/play/NewGame";
import { PageHeader, PageMain } from "@/components/ui";
import PageSkeleton from "@/components/ui/PageSkeleton";

export const metadata: Metadata = pageMeta({
  path: "/play/new",
  title: "New Game — Pick a Mode and Opponent",
  description:
    "Start an NBA draft game: play the CPU at any level, send a friend a link, or find someone online, in any mode and any pool you've unlocked.",
});

/** New game: opponent, mode, settings and standings in one place. */
export default function NewGamePage() {
  return (
    <PageMain wide>
      <PageHeader title="New game" />
      <Suspense fallback={<PageSkeleton />}>
        <NewGame />
      </Suspense>
    </PageMain>
  );
}
