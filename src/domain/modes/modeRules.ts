/**
 * How every mode plays, step by step: what its Rules button shows on every
 * game screen (src/components/play/GameInfoButtons). Group modes' steps live
 * in groupRules; a mode added to the catalog needs its steps here (a config
 * test checks every playable mode has them).
 */
import { BEAT_DRAW_OVER, HL_DRAW_STREAK, HL_WIN_STREAK } from "./dailyRatings";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";
import { cpuModeOf } from "@/domain/cpu/cpuBrain";
import type { DraftState } from "@/domain/draft/draft";
import { BLACKTOP_BUDGET } from "./blacktop";
import { BTN_PAR_MARGIN } from "./beatTheNumber";
import { CINDERELLA_ROUND_COUNT, WEEKEND_FACILITIES, seedFacility } from "./cinderella";
import { GM_BUDGET, GM_ROSTER_SIZE } from "./fullGm";
import { groupRules, type RuleStep } from "./groupRules";
import { LUX_HARD_CAP, LUX_SOFT_CAP } from "./luxuryTax";
import { ONE_MAN_REST_WEIGHT, ONE_MAN_STAR_WEIGHT } from "./oneManShow";
import { SNAKE_PICKS_EACH, SNAKE_POOL_SIZE } from "./snakeDraft";
import { MULLIGAN_COUNT } from "./mulligan";
import { CUT_TEAM_SIZE } from "./cutAndChoose";
import { MARKET_MOVERS, MARKET_MOVE_MAX, MARKET_MOVE_MIN, MARKET_TREND_HIT } from "./stockMarket";
import { HINT_COSTS } from "./mystery";
import { SUNK_COST_BUDGET } from "./modes";
import { STEAL_COUNT } from "./steal";
import { LOCKER } from "./lockerRoom";

const BLIND: RuleStep = {
  title: "Blind bids, one player at a time",
  text: "A player comes up and you both bid at once, without seeing the other's bid, or pass. The higher bid wins him and pays it; the other side keeps its money. A tie sends him to the back of the line, and a second tie is a coin flip.",
};
const PLACE: RuleStep = {
  title: "Fill your five",
  text: "Each player you win goes in a position slot, PG to C. Out of position costs him rating; teammates who played together add chemistry.",
};
const SERIES: RuleStep = {
  title: "Then a best-of-7",
  text: "Once both rosters are full, the two teams play a best-of-7. The stronger lineup wins more often, but not every time.",
};
const DEAL = (players: string): RuleStep => ({
  title: "Same pool, same money",
  text: `${players} from one pool, ${ROSTER_SIZE} spots and $${STARTING_BUDGET} each.`,
});
const ONE_LOSS: RuleStep = {
  title: "One loss ends it",
  text: "Lose a series and the run is over. Your best run goes on the standings.",
};

const STEPS: Record<string, RuleStep[]> = {
  standard: [DEAL("Ten players"), BLIND, PLACE, SERIES],
  blacktop: [
    {
      title: "3v3 on the blacktop",
      text: `$${BLACKTOP_BUDGET} each for a guard, a wing and a big; six players dealt.`,
    },
    BLIND,
    { title: "One game to 21", text: "1s inside the arc, 2s outside. First to 21 wins it." },
  ],
  "full-gm": [
    {
      title: `A ${GM_ROSTER_SIZE}-man roster`,
      text: `$${GM_BUDGET} each for ${GM_ROSTER_SIZE} spots, from twice that many players.`,
    },
    BLIND,
    {
      title: "Stars carry it",
      text: "Your star and co-stars count most in the power, the bench less. Money left over builds facilities.",
    },
    SERIES,
  ],
  deficit: [
    { title: "One side starts short", text: "A coin flip decides who starts $5 to $15 short of the full budget." },
    BLIND,
    PLACE,
    {
      title: "The gap counts",
      text: "Then a best-of-7. Ratings count the gap: a win from behind is worth more, a loss from ahead costs more.",
    },
  ],
  mystery: [
    {
      title: "Players stay hidden",
      text: "You don't see who's up until he's won: only what your hints tell you.",
    },
    {
      title: "Buy hints",
      text: `Before you bid, spend some of your budget on hints about him: position, era or team ($${HINT_COSTS.position} each), tier ($${HINT_COSTS.tier}) or his exact rating ($${HINT_COSTS.rating}).`,
    },
    BLIND,
    SERIES,
  ],
  nomination: [
    {
      title: "Take turns picking",
      text: "You and the other side take turns choosing who goes up for bid. Unsold players wait until the rest have gone up.",
    },
    BLIND,
    PLACE,
    SERIES,
  ],
  "sunk-cost": [
    {
      title: `$${SUNK_COST_BUDGET} each, and losing costs`,
      text: "Every bid you make is spent, won or lost. A tie refunds both bids. Pick your fights.",
    },
    BLIND,
    PLACE,
    SERIES,
  ],
  xfactor: [
    {
      title: "Every player has an X-Factor",
      text: "Each one carries a trait, a buff or a nerf, with a chance shown on his card.",
    },
    BLIND,
    PLACE,
    { title: "Traits swing games", text: "In the best-of-7, each trait fires on its chance in every game." },
  ],
  "second-price": [
    DEAL("Ten players"),
    {
      title: "The top bid wins, at the other's price",
      text: "The higher bid wins him but pays only what the other side bid ($1 at most if they passed). Bid what he's worth to you.",
    },
    PLACE,
    SERIES,
  ],
  "open-book": [
    {
      title: "See everything",
      text: "Every player in the pool, and the order they come up in, is shown from the start.",
    },
    BLIND,
    PLACE,
    SERIES,
  ],
  "give-and-take": [
    {
      title: "Five pairs, one at a time",
      text: `Ten players in ${ROSTER_SIZE} pairs, one pair per position, coming up in a random order. You see each pair only when it's up, and which positions are still to come. $${STARTING_BUDGET} each.`,
    },
    {
      title: "Win the bid, get the better one",
      text: "You both bid blind on each pair, or pass ($0). The higher bid pays and gets the better player; the other side gets the other one for free. Equal bids go to whoever has more money left, then a coin flip.",
    },
    {
      title: "Bid on the gap",
      text: "Every pair fills a spot on both rosters, so a pair is worth the gap between its two players. Money left at the end is worth nothing.",
    },
    SERIES,
  ],
  "luxury-tax": [
    {
      title: `Spend past $${LUX_SOFT_CAP}`,
      text: `Each side can spend up to $${LUX_HARD_CAP}, but every dollar past $${LUX_SOFT_CAP} costs power, a little more for each dollar.`,
    },
    BLIND,
    PLACE,
    SERIES,
  ],
  steal: [
    DEAL("Ten players"),
    BLIND,
    {
      title: `${STEAL_COUNT} steals each`,
      text: "When the other side wins a player, you can take him off them for nothing, and the money they paid is gone. Overpay for a star and you can lose him and the money. It needs an open roster spot.",
    },
    SERIES,
  ],
  "bidding-war": [
    {
      title: "Open bidding",
      text: "No blind bids: you and the CPU take turns raising $1 at a time on a short clock. Drop out, or run out of time, and the other side has him at its last raise.",
    },
    PLACE,
    SERIES,
  ],
  "falling-price": [
    { title: "The price falls", text: "Each player's price starts high and ticks down, live." },
    {
      title: "First to grab him gets him",
      text: "Grab him when he's worth it to you. Wait too long and the other side might.",
    },
    PLACE,
    SERIES,
  ],
  "package-deal": [
    { title: "Players come in pairs", text: "One bid buys both players in the pair." },
    BLIND,
    { title: "Six for five", text: "You end up with six players: your best five play and one sits." },
    SERIES,
  ],
  downhill: [
    { title: "Every bid lower", text: "Each real bid must be lower than your last one. $0 always works." },
    BLIND,
    PLACE,
    SERIES,
  ],
  "one-man-show": [
    DEAL("Ten players"),
    BLIND,
    PLACE,
    {
      title: "Your star carries the team",
      text: `Your best player (position fit counted) counts ${ONE_MAN_STAR_WEIGHT}× in the power and the other four ${ONE_MAN_REST_WEIGHT}× each. Fight for the star; fill the rest cheap.`,
    },
    SERIES,
  ],
  "pick-auction": [
    DEAL("Ten players"),
    {
      title: "Bid for the pick",
      text: "Each round you and the other GM blind-bid for the next pick, not for a player. The higher bid pays and takes anyone left on the board.",
    },
    {
      title: "Ties go to the edge",
      text: "A tie goes to whoever holds the edge, and then the edge passes to the other GM. A coin flip decides who has it first.",
    },
    {
      title: "Pay to choose, or to block",
      text: "Win a pick to grab the star, or just to keep him from the other side. Once a roster is full, the rest of the board goes to the other GM.",
    },
    SERIES,
  ],
  "franchise-tag": [
    DEAL("Ten players"),
    {
      title: "Tag one player, in secret",
      text: "Before the bidding, each GM tags one player on the board. Nobody sees the other's tag until his player is sold.",
    },
    BLIND,
    {
      title: "Half for you, double for them",
      text: "Win the player you tagged and you pay half your bid (rounded up). Win the other GM's tagged player and you pay double (all you have left, at most). If you both tagged him, it's a normal sale.",
    },
    PLACE,
    SERIES,
  ],
  "stock-market": [
    {
      title: "The whole board, in no order",
      text: `Ten players from one pool, ${ROSTER_SIZE} spots and $${STARTING_BUDGET} each. You see everyone on the board, but not who comes up next.`,
    },
    BLIND,
    {
      title: "Ratings move after every sale",
      text: `After each sale, ${MARKET_MOVERS} players on the board (bought or not) move ${MARKET_MOVE_MIN} to ${MARKET_MOVE_MAX} points. Each has a trend arrow: his next move goes that way ${Math.round(MARKET_TREND_HIT * 100)}% of the time.`,
    },
    {
      title: "Closing bell",
      text: "When the draft ends, ratings freeze. The series plays on the closing ratings, so buy low and hope they climb.",
    },
    PLACE,
    SERIES,
  ],
  "cut-and-choose": [
    {
      title: "No money, one board",
      text: `Ten players from one pool. Nobody bids: a coin flip picks who cuts.`,
    },
    {
      title: "You cut, they choose",
      text: `The cutter splits the ten into two teams of ${CUT_TEAM_SIZE}. The other side takes whichever team it likes, and the cutter gets the other. So cut it even.`,
    },
    {
      title: "Positions and chemistry count",
      text: "Each team plays its players in their best spots, with chemistry for teammates who played together. A split that looks even on ratings may not be.",
    },
    SERIES,
  ],
  mulligan: [
    DEAL("Ten players"),
    BLIND,
    {
      title: "One mulligan each",
      text: `Lose a player you bid on and you can call your mulligan (${MULLIGAN_COUNT} a draft): the sale's off, the winner gets their money back, and he goes straight back up for fresh blind bids, with both first bids showing. A player can only be redone once.`,
    },
    PLACE,
    SERIES,
  ],
  "locker-room": [
    DEAL("Ten players"),
    BLIND,
    {
      title: "Build a team, not a list",
      text: `On top of the usual chemistry, your five earn power for what they share: a famous duo +${LOCKER.DUO}, rivals turned teammates +${LOCKER.RIVALS}, two from the same team's same season +${LOCKER.SAME_SEASON}, two who played together +${LOCKER.TEAMMATES}, all five from one decade +${LOCKER.ERA_SQUAD}, ${LOCKER.RINGS_NEEDED}+ champions +${LOCKER.RINGS}, a Finals MVP +${LOCKER.CLUTCH}, everyone at his own position +${LOCKER.TRUE_FIVE}, and each ${LOCKER.BARGAIN_MIN_RATING}+ player won for $${LOCKER.BARGAIN_MAX_PRICE} or less +${LOCKER.BARGAIN}. A DPOY takes ${LOCKER.ANCHOR} off the other team.`,
    },
    {
      title: "Too many cooks",
      text: `More than ${LOCKER.STARS_ALLOWED} players rated ${LOCKER.STAR_RATING}+ costs ${LOCKER.COOKS} power for each one past the ${LOCKER.STARS_ALLOWED === 3 ? "third" : `${LOCKER.STARS_ALLOWED}th`}.`,
    },
    SERIES,
  ],
  "snake-draft": [
    {
      title: "No money",
      text: `${SNAKE_POOL_SIZE} players on the board. Nobody bids: you take turns picking, ${SNAKE_PICKS_EACH} each, and ${SNAKE_POOL_SIZE - SNAKE_PICKS_EACH * 2} are left over.`,
    },
    {
      title: "Snake order",
      text: "A coin flip picks who goes first. Then it snakes: 1, 2, 2, 2, 2, 1, so whoever picks second gets two in a row.",
    },
    {
      title: "Read the other side",
      text: "The whole board is in view. Take the player they need before they can, and your best fit goes in his spot.",
    },
    SERIES,
  ],
  gauntlet: [
    {
      title: "A tougher CPU every round",
      text: "Round 1 is against a Rookie CPU; every round you win brings the next level, up to Legend.",
    },
    { title: "Draft, then play", text: "Each round is a fresh draft from a new pool, then a best-of-7." },
    ONE_LOSS,
  ],
  cinderella: [
    {
      title: "You're the 16 seed",
      text: `A 64-team bracket of AI GMs. ${CINDERELLA_ROUND_COUNT} rounds, each a fresh draft with the full $${STARTING_BUDGET} and one game against whoever came out of your part of the bracket.`,
    },
    {
      title: "Seeds are everything",
      text: `Seeds set the CPU levels and facilities: the 1 seed is a Legend with an ${seedFacility(1).name}. Round 1 is the 1 seed, round 2 the 8 or 9 (the easiest), then the 4/5 pod, the 2/3 pod and two region champions.`,
    },
    {
      title: "The run builds",
      text: `You start with ${WEEKEND_FACILITIES[0].name}. Survive a weekend and the tournament money buys an upgrade over the week off: a ${WEEKEND_FACILITIES[1].name} for the Sweet 16, an ${WEEKEND_FACILITIES[2].name} for the Final Four.`,
    },
    {
      ...ONE_LOSS,
      text: `One game a round: lose it and the run is over. Win all ${CINDERELLA_ROUND_COUNT} to cut down the nets.`,
    },
  ],
  survivor: [
    { title: "Draft once", text: "Round 1 is a normal draft and series against a Starter CPU." },
    {
      title: "Your best player retires",
      text: "Every series you win, your highest-rated player retires: sign one of the run's free agents (players nobody drafted) to take his slot.",
    },
    {
      title: "A fresh team every round",
      text: "Every round after is a new CPU team from your own pool, a little weaker than yours at first and closer every round.",
    },
    ONE_LOSS,
  ],
  "perfect-team": [
    {
      title: "Every player has a price",
      text: `No opponent: build the best five you can for $${STARTING_BUDGET} from the players offered.`,
    },
    {
      title: "Positions and chemistry count",
      text: "Each player goes in a position slot; out of position costs rating, and teammates add chemistry.",
    },
    {
      title: "Your score decides it",
      text: "Your team's score wins, draws or loses against the puzzle, and your Perfect Team rating moves. The daily puzzle is one try; practice ones are any time.",
    },
  ],
  "higher-lower": [
    {
      title: "Higher or lower?",
      text: "See a player's rating, then guess whether the next one is rated higher or lower.",
    },
    { title: "Keep the streak", text: "Every right guess adds to your streak; one wrong guess ends the run." },
    { title: "A new run every day", text: "Everyone gets the same daily run. Practice runs are any time." },
    {
      title: "Every run is rated",
      text: `${HL_WIN_STREAK} or more in a row wins, ${HL_DRAW_STREAK} to ${HL_WIN_STREAK - 1} draws, fewer loses, against the run's own rating. The daily run and every practice run move your Higher or Lower rating; only the daily one pays coins.`,
    },
  ],
  "beat-the-number": [
    {
      title: "Beat the target",
      text: "Pick five players whose power beats the day's target team. The better team always wins the best-of-7.",
    },
    {
      title: "Spend as little as you can",
      text: `Every player has a price, and your score is what your winning five cost: golf scoring. Par is ${Math.round(BTN_PAR_MARGIN * 100)}% above the cheapest team that wins, so under par is a birdie.`,
    },
    { title: "One try a day", text: "Everyone gets the same puzzle; your first try is the one that counts." },
    {
      title: "Practice puzzles are rated too",
      text: `At or under par wins, up to ${BEAT_DRAW_OVER} over draws. Your first try at each practice puzzle moves your Power Golf rating like the daily one; only the daily one pays coins.`,
    },
  ],
  "rescue-job": [
    {
      title: "Take over halfway",
      text: "You inherit a bad draft halfway through: weak players on your roster and a few dollars left.",
    },
    { title: "Finish the draft", text: "Bid on the players left against the CPU, as in any draft." },
    {
      title: "Win the series",
      text: "Then a best-of-7. Win it to finish the job. Everyone gets the same rescue each day.",
    },
    {
      title: "Practice rescues are rated too",
      text: "Your first try at each practice rescue moves your Rescue Job rating like the daily one; only the daily one pays coins.",
    },
  ],
  "playoff-run": [
    {
      title: "A field of GMs, one pool",
      text: `You and the other GMs (15 CPUs, or your friends) draft ${ROSTER_SIZE} each from one shared pool, $${STARTING_BUDGET} each.`,
    },
    {
      title: "The highest bid wins",
      text: "Players come up one at a time and everyone bids blind. The highest bid wins him; a tie goes by the tie priority list.",
    },
    {
      title: "Then a bracket",
      text: "Teams are seeded by strength into a bracket of best-of-7 series. Win it all to be the champion.",
    },
  ],
  "group-gauntlet": [
    {
      title: "Same pool, same CPU",
      text: "Each round every GM drafts the same pool against the same CPU, on their own time.",
    },
    { title: "Lowest score is cut", text: "The lowest power is cut; tied for last, more money left survives." },
    {
      title: "Last one standing",
      text: "The CPU climbs from Rookie to Legend as the field shrinks. The last GM standing wins.",
    },
  ],
};

/** How a mode plays, step by step; null for a mode with none written (or no such mode). */
export function modeRules(mode: string | null | undefined): RuleStep[] | null {
  if (!mode) return null;
  return groupRules(mode) ?? (Object.hasOwn(STEPS, mode) ? STEPS[mode] : null);
}

/** A group game's mode (group_matches.mode) as its catalog mode: rows from before modes are Playoff Runs. */
export function groupCatalogMode(mode: string | null | undefined): string {
  if (!mode) return "playoff-run";
  return mode === "gauntlet" ? "group-gauntlet" : mode;
}

/** The catalog mode a 1v1 draft is playing, when its screen doesn't say: its own mode if set, else what its rules make it. */
export function draftModeId(draft: DraftState): string {
  return draft.mode && modeRules(draft.mode) ? draft.mode : cpuModeOf(draft);
}
