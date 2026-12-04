import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMeta } from "@/app/_shared/seo";
import RescueJob from "@/components/modes/RescueJob";
import PageSkeleton from "@/components/ui/PageSkeleton";

export const metadata: Metadata = pageMeta({
  path: "/rescue-job",
  title: "Rescue Job — Finish a Bad NBA Draft",
  description:
    "Take over an NBA auction draft halfway through: weak players signed, a few dollars left, a strong CPU team across the table. Finish the draft and win the series. A new rescue every day.",
});

/** Rescue Job: a daily solo puzzle on the draft screen (src/domain/modes/rescueJob). */
export default function RescueJobPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RescueJob />
    </Suspense>
  );
}
