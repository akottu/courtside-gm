import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { openSlots, type DraftState } from "@/domain/draft/draft";

/**
 * A guest's first visit: instead of the home page, they land in a draft of all-time greats against a soft CPU,
 * with a line of coaching above the bid pad (firstDraftCoach) and, at the end, the result and where to go next
 * (firstDraftHeadline). No popups: the draft teaches itself.
 */

/** The pool: Sports Illustrated's 50 greatest, every player a star (a locked pool, opened for this one draft). */
export const FIRST_DRAFT_POOL = "fox-50";
/** The CPU: Pro, so most first drafts end in a win. */
export const FIRST_DRAFT_CPU: CpuDifficulty = "pro";
/** Where a first-time guest lands. `first=1` opens the pool and turns on the coaching. */
export const FIRST_DRAFT_PATH = `/draft?category=${FIRST_DRAFT_POOL}&diff=${FIRST_DRAFT_CPU}&first=1`;

/** Browser storage: set once someone has seen the site (the home page sends nobody into a first draft after). */
export const VISITED_KEY = "cgm-onboarded";
/** Browser storage: the draft's how-to-play popup was seen (a first draft counts: it taught the same). */
export const TUTORIAL_SEEN_KEY = "courtside-gm-tutorial-seen";
/** Set on <html> while a first visit may be on its way to a draft, so the home page doesn't flash first. */
export const FIRST_VISIT_ATTRIBUTE = "data-first-visit";
/** How long the home page stays hidden at most, should the move to the draft never come. */
export const FIRST_VISIT_HIDE_MS = 4000;
/**
 * Session storage: where a first visit came from (document.referrer), kept across the move into the first draft,
 * which is a full page load whose referrer is the home page (src/data/track visitSource).
 */
export const LANDING_REFERRER_KEY = "cgm-landing-referrer";
/** A signed-in browser's Supabase session (sb-<project>-auth-token). */
export const SESSION_KEY = /^sb-.+-auth-token$/;
/** Search engines and page checkers: they get the home page, never a draft. */
export const CRAWLER = /bot|crawl|spider|slurp|lighthouse/i;

/**
 * Whether this visit to the home page goes straight into a first draft: never here before, not signed in (or
 * signing in: Google sends people back with the session in the address's #fragment), and a person.
 */
export function startsFirstDraft({
  visited,
  hasSession,
  hash,
  userAgent,
}: {
  visited: boolean;
  hasSession: boolean;
  hash: string;
  userAgent: string;
}): boolean {
  return !visited && !hasSession && !hash.includes("access_token") && !CRAWLER.test(userAgent);
}

/** One line of coaching above the bid pad: a heading and what to do now. */
export interface CoachLine {
  tone: "start" | "won" | "lost" | "even" | "place";
  title: string;
  text: string;
}

const starters = (n: number) => `${n} more starter${n === 1 ? "" : "s"}`;

/**
 * What the coach says now: before the first bid, how the auction works; after each sale, who got him, what the
 * other side bid and what's left to spend on whom; while placing a signing, where he should play. Null once the
 * draft is over.
 */
export function firstDraftCoach(draft: DraftState): CoachLine | null {
  if (draft.phase === "done") return null;
  const next = draft.currentPlayer?.name;
  const open = openSlots(draft.userRoster);
  if (draft.phase === "placing" && draft.pendingSide === "user" && draft.pendingEntry) {
    return {
      tone: "place",
      title: `Where does ${draft.pendingEntry.player.name} play?`,
      text: "Out of position costs him rating. Pick the spot that fits.",
    };
  }
  const last = draft.history.at(-1);
  if (!last) {
    return {
      tone: "start",
      title: "Your first draft · the 50 greatest",
      text: `You and the CPU each have $${draft.userBudget} to sign a starting five. Bid in secret: the higher bid gets ${next ?? "each player"}.`,
    };
  }
  if (open === 0) {
    return {
      tone: "won",
      title: "Your five is set",
      text: "The rest go to the CPU for free. Then the series decides it.",
    };
  }
  const name = last.player.name;
  const spend = `You have $${draft.userBudget} for ${starters(open)}.`;
  if (last.autoAwarded) {
    return {
      tone: last.winner === "user" ? "won" : "lost",
      title: `${last.winner === "user" ? "You get" : "The CPU gets"} ${name} for free`,
      text: "Its roster is full, so the rest are handed over.",
    };
  }
  if (last.winner === null) {
    // A tie, a mutual pass included: he goes back in the line (a second deadlock is a coin flip).
    const passed = last.userPassed && last.cpuPassed;
    return {
      tone: "even",
      title: passed ? `Nobody wanted ${name}` : `Tied for ${name}`,
      text: `${passed ? "Both sides passed" : `You both bid $${last.userBid}`}, so he comes back up later. ${spend}`,
    };
  }
  if (last.winner === "user") {
    const cpu = last.cpuPassed ? "The CPU passed." : `The CPU bid $${last.cpuBid}.`;
    return {
      tone: "won",
      title: `Signed · ${name} for $${last.amountPaid}${last.coinFlip ? " on a coin flip" : ""}`,
      text: `${cpu} ${spend}${next ? ` Spend big on ${next}, or save it?` : ""}`,
    };
  }
  const you = last.userPassed ? "You passed." : `You bid $${last.userBid}.`;
  return {
    tone: "lost",
    title: `The CPU got ${name} for $${last.amountPaid}${last.coinFlip ? " on a coin flip" : ""}`,
    text: `${you} ${spend}${next ? ` Next up: ${next}.` : ""}`,
  };
}

/** The first draft's result in a word or two: Champions, or how close it was. */
export function firstDraftHeadline(userWins: number, cpuWins: number): string {
  if (userWins > cpuWins) return userWins - cpuWins === userWins ? "Champions, in a sweep" : "Champions";
  if (userWins === 0) return "Swept";
  return cpuWins - userWins === 1 ? "So close" : "Not this time";
}
