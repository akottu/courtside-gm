import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMeta } from "@/app/_shared/seo";
import BeatTheNumber from "@/components/modes/BeatTheNumber";
import { PageMain } from "@/components/ui";
import PageSkeleton from "@/components/ui/PageSkeleton";

export const metadata: Metadata = pageMeta({
  path: "/beat-the-number",
  title: "Beat the Number — NBA Draft Golf Puzzle",
  description:
    "Pick five NBA players at set prices who beat the target team in a best-of-7, spending as little as you can. A new puzzle every day; lowest score wins.",
});

/** Beat the Number: a daily golf puzzle (src/domain/modes/beatTheNumber). */
export default function BeatTheNumberPage() {
  return (
    <PageMain>
      <Suspense fallback={<PageSkeleton />}>
        <BeatTheNumber />
      </Suspense>
    </PageMain>
  );
}
