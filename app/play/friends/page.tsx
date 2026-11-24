"use client";

import { Suspense } from "react";
import CustomGameSetup from "@/components/play/CustomGameSetup";
import GmName from "@/components/play/GmName";
import JoinByCode from "@/components/play/JoinByCode";
import PageHeading from "@/components/play/PageHeading";
import PendingChallenges from "@/components/play/PendingChallenges";
import YourGames from "@/components/play/YourGames";
import SiteHeader from "@/components/SiteHeader";

/** Custom Game (route kept at /play/friends so old links and invites still work). */
export default function CustomGamePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-7 px-5 py-10">
        <PageHeading title="Custom Game" subtitle="Any mode, any pool, any opponent: a friend, a player you challenge, or a CPU." />
        <PendingChallenges />
        <YourGames scope="friends" hideWhenEmpty />
        <Suspense fallback={null}>
          <CustomGameSetup />
        </Suspense>
        <JoinByCode />
        <GmName />
      </main>
    </>
  );
}
