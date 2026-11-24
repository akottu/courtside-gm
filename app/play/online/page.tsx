"use client";

import GmName from "@/components/play/GmName";
import OnlineSetup from "@/components/play/OnlineSetup";
import OpenGames from "@/components/play/OpenGames";
import PageHeading from "@/components/play/PageHeading";
import RatingLeaderboard from "@/components/RatingLeaderboard";
import YourGames from "@/components/play/YourGames";
import SiteHeader from "@/components/SiteHeader";

export default function OnlinePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-7 px-5 py-10">
        <PageHeading title="Online" subtitle="Rated games against GMs you don't know yet: 1v1, or a group lobby that starts when it fills. The pool is random." />
        <GmName prompt="Other players see you as" />
        <YourGames scope="online" hideWhenEmpty />
        <OnlineSetup />
        <OpenGames />
        <RatingLeaderboard />
      </main>
    </>
  );
}
