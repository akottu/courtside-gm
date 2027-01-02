import { STARTING_BUDGET } from "@/domain/types";
import { TAG_TEAM_BUDGET, teamShares } from "@/domain/pvp/tagTeam";
import type { GroupMode } from "@/domain/pvp/groupModes";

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

/** How each group mode with steps plays, step by step (The Cut's and Playoff Run's are on their own pages). */
const GROUP_RULE_STEPS: Partial<Record<GroupMode, RuleStep[]>> = {
  "sealed-list": [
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
  ],
  "read-the-room": [
    {
      title: "Everyone gets the same pool",
      text: `One shared pool, five players per GM, and $${STARTING_BUDGET} each.`,
    },
    {
      title: "One player at a time, bids hidden",
      text: "A player comes up and every GM bids on him, or passes, without seeing anyone else's bid.",
    },
    {
      title: "The middle bid wins",
      text: "The bids are lined up low to high and the one in the middle wins him, at that price (with an even count, the lower of the middle two). The highest bid doesn't win, and passes don't count. A tie at the middle goes to whoever has more money left.",
    },
    {
      title: "See the room, then go again",
      text: "Every bid is shown, with the middle one marked, before the next player comes up. Run out of money and you sit out the bidding; you fill your five with the players nobody takes, for free.",
    },
    {
      title: "Then the playoffs",
      text: "Every team is seeded by its strength into a bracket of best-of-7 series. Win it all to be the champion; your place, and rating, is how far you get.",
    },
  ],
  "tag-team": [
    {
      title: "Pick your sides",
      text: `Two teams, 2v2, 3v4 or any split. Each team gets $${TAG_TEAM_BUDGET}, split evenly: two GMs get $${teamShares(2)[0]} each, four get $${teamShares(4)[0]}.`,
    },
    {
      title: "Your bids add up",
      text: "Players come up one at a time. Every GM bids from their own share, and your team's bid is your bids added together: you $6 and your teammate $4 is a $10 team bid. The higher team total wins, and each GM pays only what they put in.",
    },
    {
      title: "See your team's bids",
      text: "You see what your teammates have put in on the player up (CPU teammates bid the moment he comes up), but not the other team's bids until he's decided. Then every bid is shown.",
    },
    {
      title: "Talk it over",
      text: "Your team has its own chat that the other team can't see. Plan who to chase and who chips in.",
    },
    {
      title: "One roster, one series",
      text: "Each team fills one shared starting five, then the two teams play a best-of-7.",
    },
  ],
};

/**
 * How a group mode plays, step by step: its page shows them, and the game
 * screen opens them from its Rules button. Null for a mode without steps.
 */
export function groupRules(mode: string | null | undefined): RuleStep[] | null {
  return mode && Object.hasOwn(GROUP_RULE_STEPS, mode) ? (GROUP_RULE_STEPS[mode as GroupMode] ?? null) : null;
}
