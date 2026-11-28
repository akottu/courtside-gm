"use client";

import { Suspense } from "react";
import CustomGameSetup from "@/components/play/CustomGameSetup";
import GmName from "@/components/play/GmName";
import JoinByCode from "@/components/play/JoinByCode";
import SiteHeader from "@/components/site/SiteHeader";
import { PageHeader, PageMain } from "@/components/ui";
import PageSkeleton from "@/components/ui/PageSkeleton";

/** Custom Game (route kept at /play/friends so old links and invites still work). */
export default function CustomGamePage() {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <PageHeader title="Custom Game" subtitle="Any mode, any pool, against a friend, a GM you pick, or a CPU." />
        <Suspense fallback={<PageSkeleton />}>
          <CustomGameSetup aside={<JoinByCode />} />
        </Suspense>
        <GmName />
      </PageMain>
    </>
  );
}
