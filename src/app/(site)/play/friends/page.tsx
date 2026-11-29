import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import { Suspense } from "react";
import CustomGameSetup from "@/components/play/CustomGameSetup";
import GmName from "@/components/play/GmName";
import JoinByCode from "@/components/play/JoinByCode";
import { PageHeader, PageMain } from "@/components/ui";
import PageSkeleton from "@/components/ui/PageSkeleton";

export const metadata: Metadata = pageMeta({
  path: "/play/friends",
  title: "Custom Game — Draft Against Friends",
  description:
    "Set up any NBA draft mode your way: send a friend an invite link, challenge a GM, or play the CPU, with any player pool you've unlocked.",
});

/** Custom Game (route kept at /play/friends so old links and invites still work). */
export default function CustomGamePage() {
  return (
    <PageMain>
      <PageHeader title="Custom Game" subtitle="Any mode, any pool, against a friend, a GM you pick, or a CPU." />
      <Suspense fallback={<PageSkeleton />}>
        <CustomGameSetup aside={<JoinByCode />} />
      </Suspense>
      <GmName />
    </PageMain>
  );
}
