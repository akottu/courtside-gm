"use client";

import { Suspense } from "react";
import CustomGameSetup from "@/components/play/CustomGameSetup";
import GmName from "@/components/play/GmName";
import JoinByCode from "@/components/play/JoinByCode";
import PendingChallenges from "@/components/play/PendingChallenges";
import YourGames from "@/components/play/YourGames";
import SiteHeader from "@/components/SiteHeader";
import { PageHeader, PageMain } from "@/components/ui";

/** Custom Game (route kept at /play/friends so old links and invites still work). */
export default function CustomGamePage() {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <PageHeader title="Custom Game" subtitle="Any mode, any pool, against a friend, a GM you pick, or a CPU." />
        <PendingChallenges />
        <YourGames scope="friends" hideWhenEmpty />
        <Suspense fallback={null}>
          <CustomGameSetup aside={<JoinByCode />} />
        </Suspense>
        <GmName />
      </PageMain>
    </>
  );
}
