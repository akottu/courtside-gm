import { btnOutline } from "@/components/ui";

/**
 * The home page's challenge cards (Daily draft, Weekly challenge, Mode of the week, Franchise of the month) share one
 * shell (ChallengeCard, ChallengeHeading) and these colors, so they look and read the same; each card only picks its
 * tone.
 */
export type ChallengeTone = "daily" | "weekly" | "mode" | "franchise";

export const TONES: Record<ChallengeTone, { card: string; label: string; button: string }> = {
  daily: {
    card: "border-emerald-900/60 bg-[#08140f]",
    label: "text-emerald-300",
    button: "bg-emerald-400 text-emerald-950 hover:bg-emerald-300",
  },
  weekly: {
    card: "border-sky-900/60 bg-[#08121a]",
    label: "text-sky-300",
    button: "bg-sky-400 text-sky-950 hover:bg-sky-300",
  },
  mode: {
    card: "border-pink-900/60 bg-[#170b12]",
    label: "text-pink-300",
    button: "bg-pink-400 text-pink-950 hover:bg-pink-300",
  },
  franchise: {
    card: "border-orange-900/60 bg-[#170e08]",
    label: "text-orange-300",
    button: "bg-orange-500 text-neutral-950 hover:bg-orange-400",
  },
};

/** The card's label color, for its rank and its rules box. */
export const challengeLabelClass = (tone: ChallengeTone) => TONES[tone].label;

/** The card's main button, in its color. */
export const challengeButton = (tone: ChallengeTone) =>
  `inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-[14px] px-5 font-button text-[15px] font-extrabold transition active:scale-[0.98] disabled:opacity-50 ${TONES[tone].button}`;

/** Its side buttons (Standings, Your team, Share). */
export const challengeSideButton = `${btnOutline} min-h-[46px]`;
