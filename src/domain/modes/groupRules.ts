import { STARTING_BUDGET } from "@/domain/types";
import { TAG_TEAM_BUDGET, teamShares } from "@/domain/pvp/tagTeam";

/** One step of how a group mode plays. */
export interface RuleStep {
  title: string;
  text: string;
}

const LIST_STEPS: RuleStep[] = [
  { title: "Everyone gets the same pool", text: `One shared pool, five players per GM, and $${STARTING_BUDGET} each.` },
  {
    title: "Hand in your list",
    text: "A bid on every player, or a pass, before anyone sees anything. Nothing changes once it's in.",
  },
];
const ROUND_ROBIN: RuleStep = {
  title: "Everyone plays everyone",
  text: "Every team plays every other in a best-of-7. Most series won takes it; point differential breaks ties.",
};

/**
 * How a group mode plays, step by step: its page shows them, and the game
 * screen opens them from its Rules button. Null for a mode without steps.
 */
export function groupRules(mode: string | null | undefined): RuleStep[] | null {
  if (mode === "sealed-list")
    return [
      ...LIST_STEPS,
      {
        title: "The lists settle the draft",
        text: "When the last list is in, each player goes to the highest bid, in pool order, and you fill your five.",
      },
      ROUND_ROBIN,
      {
        title: "Then the playoffs",
        text: "With four or more GMs, the top four go on: 1st plays 4th and 2nd plays 3rd, the winners meet in the final. The final's winner is the champion; everyone's place, and rating, counts both the standings and the playoffs.",
      },
    ];
  if (mode === "read-the-room")
    return [
      ...LIST_STEPS,
      {
        title: "The median bid wins",
        text: "When the last list is in, players come up in pool order and each goes to the middle bid of those made (the lower middle one on an even count), at that price. A tie there goes to whoever has more money left.",
      },
      ROUND_ROBIN,
    ];
  if (mode === "tag-team")
    return [
      {
        title: "Pick your sides",
        text: `Two teams, 2v2, 3v4 or any split. Each team gets $${TAG_TEAM_BUDGET}, split evenly: two GMs get $${teamShares(2)[0]} each, four get $${teamShares(4)[0]}.`,
      },
      {
        title: "Bid together",
        text: "Players come up one at a time. Every GM bids from their own share, your team's bid is the total, and the higher total wins. Each GM pays what they put in.",
      },
      {
        title: "Talk it over",
        text: "Your team has its own chat that the other team can't see. Plan who to chase and who chips in.",
      },
      {
        title: "One roster, one series",
        text: "Each team fills one shared starting five, then the two teams play a best-of-7.",
      },
    ];
  return null;
}
