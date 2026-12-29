import type { ReactNode } from "react";
import { TONES, type ChallengeTone } from "@/components/home/challengeTones";

/**
 * A home challenge card (challengeTones.ts): its label, title and countdown (ChallengeHeading), a line about your
 * standing, then a main button and side buttons. On wide screens the cards share rows, so their parts line up side by side. */
export default function ChallengeCard({
  tone,
  labelledBy,
  expanded,
  children,
}: {
  tone: ChallengeTone;
  labelledBy: string;
  /** Its standings or team are open below. */
  expanded: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={`relative flex w-full min-w-0 flex-col gap-2.5 rounded-[18px] border p-5 text-left md:grid md:grid-rows-subgrid ${
        TONES[tone].card
      } ${expanded ? "md:row-span-6" : "md:row-span-3"}`}
    >
      {children}
    </section>
  );
}
