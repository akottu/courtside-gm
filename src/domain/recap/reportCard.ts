/**
 * The draft report card on the results screen: a GM label for the draft, with one line saying why, then the best
 * buy, the biggest overpay and the money left. Picked from the bids by fixed rules (no AI), so the same draft always
 * gets the same card. The copy names the other side "they" or "your opponent", never what kind of opponent it is.
 */
import { chemistryBoost } from "@/domain/draft/chemistry";
import type { HistoryEntry } from "@/domain/draft/draft";
import { teamStrength } from "@/domain/simulation/simulation";
import type { Roster, RosterEntry } from "@/domain/types";

/** What the rules read: one side's draft, from its roster, its bids and what both sides spent. */
export interface DraftFacts {
  /** The user's players, with what each cost. */
  mine: RosterEntry[];
  /** Each sale, in order. */
  history: HistoryEntry[];
  /** What each side started with. */
  budget: number;
  /** What each side had left at the end. */
  moneyLeft: number;
  theirMoneyLeft: number;
  /** Each side's power, with chemistry. */
  power: number;
  theirPower: number;
  /** The user's chemistry boost. */
  chemistry: number;
}

/** The facts of a finished one-on-one draft. */
export function draftFacts(
  draft: {
    userRoster: Roster;
    cpuRoster: Roster;
    history: HistoryEntry[];
    userBudget: number;
    cpuBudget: number;
    category: string;
  },
  budget: number,
  /** Each side's power as the mode played it, when it isn't power with chemistry (Luxury Tax takes its tax off). */
  powers?: { user: number; cpu: number },
): DraftFacts {
  const chemistry = chemistryBoost(draft.userRoster, draft.category);
  return {
    mine: draft.userRoster.filter((e): e is RosterEntry => e !== null),
    history: draft.history,
    budget,
    moneyLeft: draft.userBudget,
    theirMoneyLeft: draft.cpuBudget,
    power: powers?.user ?? teamStrength(draft.userRoster) + chemistry,
    theirPower: powers?.cpu ?? teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category),
    chemistry,
  };
}

/** A player's worth for what he cost: his rating, less the share of the budget he took (all of it costs 40). */
const value = (e: RosterEntry, budget: number) => e.player.rating - (40 * e.paid) / budget;

/** The user's wins at auction (not handed over), with what it would have taken: $0 over a pass, their bid + 1 else. */
function wins(history: HistoryEntry[]) {
  return history
    .filter((h) => h.winner === "user" && !h.autoAwarded && !h.tie)
    .map((h) => ({ entry: h, needed: h.cpuPassed ? 0 : h.cpuBid + 1, paid: h.amountPaid }));
}

/** The five best-rated players up for bid in a draft (ids), whoever got them. */
function topFive(history: HistoryEntry[]): number[] {
  const seen = new Map(history.map((h) => [h.player.id, h.player.rating]));
  return Array.from(seen)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id]) => id);
}

/** What the rules measure, worked out once. */
function measure(f: DraftFacts) {
  const spent = f.budget - f.moneyLeft;
  const theirSpent = f.budget - f.theirMoneyLeft;
  const sold = wins(f.history);
  const best = f.mine.reduce<RosterEntry | null>((b, e) => (!b || e.player.rating > b.player.rating ? e : b), null);
  // The sales in order (a tie that went back in the queue isn't one), and where the best player came in them.
  const sales = f.history.filter((h) => h.winner !== null);
  const bestRound = best ? sales.findIndex((h) => h.player.id === best.player.id && h.winner === "user") : -1;
  const priciest = f.mine.reduce<RosterEntry | null>((b, e) => (!b || e.paid > b.paid ? e : b), null);
  return {
    spent,
    theirSpent,
    gap: f.power - f.theirPower,
    best,
    bestRound,
    sales: sales.length,
    priciest,
    priciestShare: priciest ? priciest.paid / f.budget : 0,
    snipes: sold.filter((s) => s.needed > 0 && s.paid === s.needed).length,
    overpays: sold.filter((s) => s.paid - s.needed >= 5).length,
    // Of the five best players up for bid this draft, how many are yours.
    stars: topFive(f.history).filter((id) => f.mine.some((e) => e.player.id === id)).length,
    cheap: f.mine.filter((e) => e.paid <= 1).length,
    outbid: f.history.filter((h) => h.winner === "cpu" && !h.userPassed && h.userBid > 0).length,
    passes: f.history.filter((h) => h.userPassed).length,
    flips: f.history.filter((h) => h.coinFlip).length,
  };
}

type Measures = ReturnType<typeof measure>;

export interface GmLabel {
  id: string;
  /** What the card calls the GM ("Bargain Hunter"). */
  name: string;
  /** The rule in a few words, for the list of labels. */
  rule: string;
  /** Whether this draft earns it. */
  earned: (m: Measures, f: DraftFacts) => boolean;
  /** The one line under the label, for this draft. */
  line: (m: Measures, f: DraftFacts) => string;
}

const pct = (x: number) => Math.round(x * 100);
const money = (n: number) => `$${n}`;
const power = (x: number) => Math.abs(x).toFixed(1);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Every label, rarest and most telling first: a draft gets the first one it earns, so a draft that fits several
 * gets the one that says the most about it. The last one always fits.
 */
export const GM_LABELS: GmLabel[] = [
  {
    id: "heist",
    name: "The Heist",
    rule: "a point more power than theirs for half the money or less",
    earned: (m) => m.gap >= 1 && m.theirSpent > 0 && m.spent * 2 <= m.theirSpent,
    line: (m) => `More power than theirs for ${money(m.spent)}. They spent ${money(m.theirSpent)}.`,
  },
  {
    id: "all-in",
    name: "All-In",
    rule: "two thirds of the budget or more on one player",
    earned: (m) => m.priciestShare >= 2 / 3,
    line: (m) => `${pct(m.priciestShare)}% of the budget on ${m.priciest!.player.name}.`,
  },
  {
    id: "sniper",
    name: "Sniper",
    rule: "won three or more players by exactly $1",
    earned: (m) => m.snipes >= 3,
    line: (m) => `Won ${plural(m.snipes, "player")} by exactly $1 over their bid.`,
  },
  {
    id: "closer",
    name: "Closer",
    rule: "the best player you got came in the last two picks",
    earned: (m) => m.bestRound >= 0 && m.bestRound >= m.sales - 2 && m.sales > 4,
    line: (m) => `Saved the best for last: ${m.best!.player.name} came in the final picks.`,
  },
  {
    id: "overpayer",
    name: "Overpayer",
    rule: "paid $5 or more over what it took, twice",
    earned: (m) => m.overpays >= 2,
    line: (m) => `Paid $5 or more over what it took ${m.overpays === 2 ? "twice" : plural(m.overpays, "time")}.`,
  },
  {
    id: "bargain-hunter",
    name: "Bargain Hunter",
    rule: "more power for 30% less money than theirs",
    earned: (m) => m.gap > 0 && m.theirSpent > 0 && m.spent <= m.theirSpent * 0.7,
    line: (m) => `Your five cost ${pct(1 - m.spent / m.theirSpent)}% less than theirs for more power.`,
  },
  {
    id: "star-collector",
    name: "Star Collector",
    rule: "four or more of the five best players up for bid",
    earned: (m) => m.stars >= 4,
    line: (m) => `Got ${m.stars} of the 5 best players up for bid.`,
  },
  {
    id: "chemistry-lab",
    name: "Chemistry Lab",
    rule: "a point or more of power from chemistry",
    earned: (_m, f) => f.chemistry >= 1,
    line: (_m, f) => `Teammates everywhere: +${f.chemistry.toFixed(1)} power from chemistry.`,
  },
  {
    id: "juggernaut",
    name: "Juggernaut",
    rule: "5 or more power over theirs",
    earned: (m) => m.gap >= 5,
    line: (m) => `${power(m.gap)} more power than theirs going into the series.`,
  },
  {
    id: "big-spender",
    name: "Big Spender",
    rule: "half the budget or more on one player",
    earned: (m) => m.priciestShare >= 0.5,
    line: (m, f) => `${m.priciest!.player.name} took ${money(m.priciest!.paid)} of your ${money(f.budget)}.`,
  },
  {
    id: "dollar-store",
    name: "Dollar Store",
    rule: "three or more players for $1 or less",
    earned: (m) => m.cheap >= 3,
    line: (m) => `${plural(m.cheap, "player")} for a dollar or less.`,
  },
  {
    id: "penny-pincher",
    name: "Penny Pincher",
    rule: "finished with $8 or more unspent",
    earned: (_m, f) => f.moneyLeft >= 8,
    line: (_m, f) => `Finished with ${money(f.moneyLeft)} unspent.`,
  },
  {
    id: "outbid",
    name: "Outbid",
    rule: "lost four or more players you bid on",
    earned: (m) => m.outbid >= 4,
    line: (m) => `Outbid on ${plural(m.outbid, "player")} you wanted.`,
  },
  {
    id: "patient",
    name: "The Patient One",
    rule: "passed on four or more players",
    earned: (m) => m.passes >= 4,
    line: (m) => `Passed on ${plural(m.passes, "player")} and waited for yours.`,
  },
  {
    id: "coin-flipper",
    name: "Coin Flipper",
    rule: "two or more ties settled by a coin flip",
    earned: (m) => m.flips >= 2,
    line: (m) => `${plural(m.flips, "tie")} went to a coin flip.`,
  },
  {
    id: "fast-starter",
    name: "Fast Starter",
    rule: "the best player you got came in the first two picks",
    earned: (m) => m.bestRound >= 0 && m.bestRound < 2,
    line: (m) => `${m.best!.player.name} in the first two picks, and a team built around him.`,
  },
  {
    id: "underdog",
    name: "Underdog",
    rule: "3 or more power behind theirs",
    earned: (m) => m.gap <= -3,
    line: (m) => `Went into the series ${power(m.gap)} power behind.`,
  },
  {
    id: "balanced-builder",
    name: "Balanced Builder",
    rule: "no player over a third of the budget",
    earned: (m, f) => f.mine.length > 0 && m.priciestShare <= 1 / 3,
    line: () => "No player cost more than a third of the budget.",
  },
  {
    id: "dead-heat",
    name: "Dead Heat",
    rule: "within half a point of their power",
    earned: (m) => Math.abs(m.gap) < 0.5,
    line: (m) =>
      Math.abs(m.gap) < 0.05
        ? "Dead even on power: it came down to the games."
        : `Within ${power(m.gap)} of their power: it came down to the games.`,
  },
  {
    id: "every-dollar",
    name: "Every Dollar",
    rule: "spent the whole budget",
    earned: (_m, f) => f.moneyLeft === 0,
    line: () => "Spent the whole budget.",
  },
  {
    id: "steady-hand",
    name: "Steady Hand",
    rule: "none of the above: a sensible draft",
    earned: () => true,
    line: (m) =>
      `${money(m.spent)} spent, ${m.gap >= 0 ? `${power(m.gap)} power ahead` : `${power(m.gap)} power behind`}.`,
  },
];

/** The card's three lines: [what it is, the player, the detail]. */
export interface ReportLine {
  kind: "best-buy" | "overpaid" | "money-left";
  /** The lead ("Best buy", "Overpaid", a dollar figure). */
  lead: string;
  /** The player it's about, if any. */
  player?: string;
  /** The rest of the line. */
  detail: string;
}

export interface ReportCard {
  label: GmLabel;
  line: string;
  lines: ReportLine[];
}

/** A finished draft's report card, or null when the user got nobody. */
export function reportCard(f: DraftFacts): ReportCard | null {
  if (f.mine.length === 0) return null;
  const m = measure(f);
  const label = GM_LABELS.find((l) => l.earned(m, f))!;
  const bestBuy = f.mine.reduce((b, e) => (value(e, f.budget) > value(b, f.budget) ? e : b));
  const worst = wins(f.history).reduce<ReturnType<typeof wins>[number] | null>(
    (w, s) => (!w || s.paid - s.needed > w.paid - w.needed ? s : w),
    null,
  );
  const overpaid: ReportLine =
    worst && worst.paid - worst.needed >= 2
      ? {
          kind: "overpaid",
          lead: "Overpaid",
          player: worst.entry.player.name,
          detail: worst.entry.cpuPassed
            ? `${money(worst.paid)} when they passed`
            : `${money(worst.paid)} when they bid ${money(worst.entry.cpuBid)}`,
        }
      : { kind: "overpaid", lead: "No overpays", detail: "every buy within a dollar of what it took" };
  return {
    label,
    line: label.line(m, f),
    lines: [
      {
        kind: "best-buy",
        lead: "Best buy",
        player: bestBuy.player.name,
        detail: `for ${money(bestBuy.paid)}, a ${bestBuy.player.rating}`,
      },
      overpaid,
      {
        kind: "money-left",
        lead: `${money(f.moneyLeft)} left`,
        detail: f.moneyLeft === 0 ? "on the table. Every dollar went to work." : "on the table.",
      },
    ],
  };
}
