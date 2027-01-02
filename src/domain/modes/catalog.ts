/**
 * Every mode you can start from the modes list and the New game screen, in
 * display order: its name, look, page, one-line pitch, what kind of game it is
 * and who it can be played against. One list, so a new mode shows up in both.
 */
import { SERIES_GAMES } from "@/domain/simulation/simulation";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";
import {
  GROUP_RATED_MODES,
  KIND_COLORS,
  LIVE_ONLY_MODES,
  RATING_BOARDS,
  type GameModeId,
  type GroupLobbyMode,
} from "./modes";
import { SNAKE_PICKS_EACH, SNAKE_POOL_SIZE } from "./snakeDraft";

export interface ModeInfo {
  /** Matches games.mode as written by saveModeGame. */
  id: string;
  name: string;
  emoji: string;
  color: string;
  href: string;
  tagline: string;
  /** Who you play: "1v1" modes work vs the CPU and online; "Solo" runs are vs the CPU; "Group" is 2–8 GMs;
   *  "Puzzle" is quick, no draft, made to share. */
  kind: "1v1" | "Solo" | "Group" | "Puzzle";
  /** Where it can be played, shown on the tile (many modes are more than one kind of game). */
  plays: ("Solo" | "CPU" | "Online" | "Friends" | "Puzzle")[];
  /** Not built yet: shown greyed out with a Soon tag. */
  soon?: boolean;
  /** How Play again repeats it (a saved game, the home page's Play; src/domain/modes/replay.ts): "pool" plays the same
   *  pool vs the CPU again, "run" starts the run over (it picks its own pools), none: no Play again. From the kind
   *  unless set: 1v1 and Group "pool", Solo "run". */
  replay?: ReplayKind;
}

/** How a mode is played again: the same pool again, or the run from the start. */
export type ReplayKind = "pool" | "run";

export const EVERYWHERE: ModeInfo["plays"] = ["CPU", "Online", "Friends"];

/** How each kind of mode is played again, unless its entry says otherwise (puzzles: no Play again; a group mode's
 *  page sets the next game up). */
const KIND_REPLAY: Partial<Record<ModeInfo["kind"], ReplayKind>> = { "1v1": "pool", Solo: "run", Group: "pool" };

// 1v1 modes first (vs the CPU any time, rated online), then the solo runs, then the group mode.
const ENTRIES: Omit<ModeInfo, "color">[] = [
  {
    id: "standard",
    name: "Standard",
    emoji: "⭐",
    href: "/draft?category=random",
    tagline: `${ROSTER_SIZE} slots · $${STARTING_BUDGET} each · best-of-${SERIES_GAMES}`,
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "blacktop",
    name: "Blacktop",
    emoji: "🏀",
    href: "/blacktop",
    tagline: "3v3 · $15 each · one game to 21",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "full-gm",
    name: "Full GM",
    emoji: "📋",
    href: "/full-gm",
    tagline: "13-man roster · $100 · leftover money builds facilities",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "deficit",
    name: "Deficit",
    emoji: "📉",
    href: "/deficit",
    tagline: "Either GM (you or the CPU) may start $5–15 short · ratings count the gap",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "mystery",
    name: "Mystery",
    emoji: "🔍",
    href: "/mystery",
    tagline: "Players hidden until they're won · buy hints",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "nomination",
    name: "Nomination",
    emoji: "🗣️",
    href: "/nomination",
    tagline: "Take turns picking who's up for bid",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "sunk-cost",
    name: "Sunk Cost",
    emoji: "💸",
    href: "/sunk-cost",
    tagline: "$50 · lose a bid, still pay it",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "xfactor",
    name: "X-Factor",
    emoji: "✨",
    href: "/x-factor",
    tagline: "Every player has a trait that may swing a game",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "gauntlet",
    name: "Gauntlet",
    emoji: "🔥",
    href: "/gauntlet",
    tagline: "A tougher CPU every round · how far can you go?",
    kind: "Solo",
    plays: ["Solo"],
  },
  {
    id: "cinderella",
    name: "Cinderella",
    emoji: "🪄",
    href: "/cinderella",
    tagline: "The 16 seed in a 64-team bracket · one game a round, win or go home",
    kind: "Solo",
    plays: ["Solo"],
  },
  {
    id: "survivor",
    name: "Survivor",
    emoji: "⛺",
    href: "/survivor",
    tagline: "Draft once · win and your best player retires · how long can it last?",
    kind: "Solo",
    plays: ["Solo"],
  },
  {
    id: "perfect-team",
    name: "Perfect Team",
    emoji: "🧩",
    href: "/perfect-team",
    tagline: "No opponent · every player has a price · build the best five for $25",
    kind: "Puzzle",
    plays: ["Puzzle"],
  },
  {
    id: "higher-lower",
    name: "Higher or Lower",
    emoji: "↕️",
    href: "/higher-lower",
    tagline: "Is the next player rated higher or lower? · a new run every day",
    kind: "Puzzle",
    plays: ["Puzzle"],
  },
  {
    id: "beat-the-number",
    name: "Power Golf",
    emoji: "⛳",
    href: "/beat-the-number",
    tagline: "Five who beat the target team, as cheap as you can · golf scoring",
    kind: "Puzzle",
    plays: ["Puzzle"],
  },
  {
    id: "rescue-job",
    name: "Rescue Job",
    emoji: "🛟",
    href: "/rescue-job",
    tagline: "Take over a bad draft halfway · weak players, a few dollars · win the series",
    kind: "Puzzle",
    plays: ["Puzzle"],
  },
  {
    id: "playoff-run",
    name: "Playoff Run",
    emoji: "🏆",
    href: "/playoff-run",
    tagline: "You and 15 CPU GMs draft from one 80-player pool · then a 16-team bracket",
    kind: "Solo",
    plays: ["Solo"],
  },
  {
    id: "group-gauntlet",
    name: "The Cut",
    emoji: "✂️",
    href: "/the-cut",
    tagline: "Lowest power is cut each round · last one standing",
    kind: "Group",
    plays: ["CPU", "Online", "Friends"],
  },
  {
    id: "sealed-list",
    name: "Sealed List",
    emoji: "📝",
    href: "/sealed-list",
    tagline: "2–8 GMs hand in every bid up front · everyone plays everyone, then the top 4 play it off",
    kind: "Group",
    plays: EVERYWHERE,
  },
  {
    id: "read-the-room",
    name: "Read the Room",
    emoji: "🫂",
    href: "/read-the-room",
    tagline: "3–8 GMs, one player at a time · the middle bid wins, not the highest",
    kind: "Group",
    plays: EVERYWHERE,
  },
  {
    id: "tag-team",
    name: "Tag Team",
    emoji: "🤝",
    href: "/tag-team",
    tagline: "Two teams of GMs · one shared roster and budget per team · team chat",
    kind: "Group",
    plays: EVERYWHERE,
  },
  {
    id: "second-price",
    name: "Second Price",
    emoji: "🔖",
    href: "/second-price",
    tagline: "Top bid wins, but pays the runner-up's bid",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "give-and-take",
    name: "Give and Take",
    emoji: "⚖️",
    href: "/give-and-take",
    tagline: "Five pairs, one per position · win the bid, get the better one · they get the other",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "luxury-tax",
    name: "Luxury Tax",
    emoji: "💎",
    href: "/luxury-tax",
    tagline: "Spend past $25 up to $50 · every dollar over costs power, more each time",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "steal",
    name: "Steal",
    emoji: "🥷",
    href: "/steal",
    tagline: "Twice a draft, take a player they just won · free, and their money's gone",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "bidding-war",
    name: "Bidding War",
    emoji: "🔨",
    href: "/bidding-war",
    tagline: "No blind bids · raise $1 at a time until someone drops out",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "falling-price",
    name: "Falling Price",
    emoji: "⌛",
    href: "/falling-price",
    tagline: "The price ticks down live · first GM to grab him gets him",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "package-deal",
    name: "Package Deal",
    emoji: "🔗",
    href: "/package-deal",
    tagline: "Players come up in pairs · one bid buys both · your worst one is cut",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "downhill",
    name: "Downhill",
    emoji: "⛷️",
    href: "/downhill",
    tagline: "Every bid must be lower than your last one",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "one-man-show",
    name: "One-Man Show",
    emoji: "🎤",
    href: "/one-man-show",
    tagline: "Your best player counts double · the other four count half",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "snake-draft",
    name: "Snake Draft",
    emoji: "🐍",
    href: "/snake-draft",
    tagline: `No money · take turns picking · ${SNAKE_PICKS_EACH} each from ${SNAKE_POOL_SIZE}`,
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "locker-room",
    name: "Locker Room",
    emoji: "🚪",
    href: "/locker-room",
    tagline: "Duos, rivals, rings, eras and bargains add power · too many stars cost it",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "pick-auction",
    name: "Pick Auction",
    emoji: "👆",
    href: "/pick-auction",
    tagline: "Bid for the next pick, not a player · the winner takes anyone left",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  {
    id: "stock-market",
    name: "Stock Market",
    emoji: "📈",
    href: "/stock-market",
    tagline: "Ratings move after every sale · buy low, close high",
    kind: "1v1",
    plays: EVERYWHERE,
  },
  // Coming soon.
  {
    id: "career",
    name: "Story Mode",
    emoji: "📖",
    href: "#",
    tagline: "Build one franchise over seasons · trades, contracts, rivals",
    kind: "Solo",
    plays: [],
    soon: true,
  },
];

/** Every mode, coloured by its kind (src/domain/modes/modes KIND_COLORS). */
export const MODE_CATALOG: ModeInfo[] = ENTRIES.map((m) => ({
  ...m,
  color: KIND_COLORS[m.kind],
  replay: m.soon ? undefined : (m.replay ?? KIND_REPLAY[m.kind]),
}));

/** Who a new game is against, on the New game screen ("solo": runs and daily puzzles, no opponent GM). */
export type Opponent = "solo" | "cpu" | "friend" | "online";

/** The opponent that plays a mode by default: solo runs and puzzles are Solo, everything else the CPU. */
export const defaultOpponentFor = (mode: Pick<ModeInfo, "kind"> | undefined): Opponent =>
  mode?.kind === "Solo" || mode?.kind === "Puzzle" ? "solo" : "cpu";

/** The kinds of game in the order the New game screen lists them: Runs and Daily puzzles (Solo), then Heads up and Group. */
export const KIND_ORDER: { kind: ModeInfo["kind"]; name: string; sub: Record<Opponent, string> }[] = [
  {
    kind: "Solo",
    name: "Runs",
    sub: { solo: "Just you, against a run of CPUs", cpu: "", friend: "", online: "" },
  },
  {
    kind: "Puzzle",
    name: "Daily puzzles",
    sub: { solo: "A new one every day · no draft", cpu: "", friend: "", online: "" },
  },
  {
    kind: "1v1",
    name: "Heads up",
    sub: { solo: "", cpu: "You and one CPU GM", friend: "You and a friend", online: "You and someone online · rated" },
  },
  {
    kind: "Group",
    name: "Group",
    sub: {
      solo: "",
      cpu: "You and a field of CPU GMs",
      friend: "2 to 8 GMs",
      online: "An open lobby · starts when it's full",
    },
  },
];

/**
 * The modes that can be played against this opponent (built ones only): Solo
 * is the runs and the daily puzzles; the CPU, a friend and online are the
 * 1v1 and group modes playable that way.
 */
export function modesFor(opponent: Opponent, catalog: ModeInfo[] = MODE_CATALOG): ModeInfo[] {
  if (opponent === "solo") return catalog.filter((m) => !m.soon && (m.kind === "Solo" || m.kind === "Puzzle"));
  const plays: ModeInfo["plays"][number] = opponent === "cpu" ? "CPU" : opponent === "friend" ? "Friends" : "Online";
  return catalog.filter((m) => !m.soon && (m.kind === "1v1" || m.kind === "Group") && m.plays.includes(plays));
}

/**
 * Where "Play" against the CPU goes: the mode's page with the pool and the CPU
 * level on it (a 1v1 mode), or just its page (solo runs and group fields pick
 * their own).
 */
export function cpuStartHref(mode: ModeInfo, category: string, tier: string): string {
  if (mode.kind !== "1v1") return mode.href;
  const [path] = mode.href.split("?");
  return `${path}?category=${encodeURIComponent(category)}&diff=${tier}`;
}

/** A friend game's id for a mode, as the group server takes it (The Cut is "gauntlet" there). */
export const friendModeChoice = (id: string) => (id === "group-gauntlet" ? "gauntlet" : id);

/**
 * A mode's kind, which colours its name on a neutral surface (kit/ModeName), by its catalog id: a saved game's or a
 * match's mode. A mode that isn't listed (Open Book, Mulligan and the others no longer offered) is head-to-head.
 */
export const modeKindOf = (id: string | null | undefined): ModeInfo["kind"] =>
  MODE_CATALOG.find((m) => m.id === id)?.kind ?? "1v1";

/** A group game's kind by its group mode (group_matches.mode: The Cut is "gauntlet" there, none is Playoff Run). */
export const groupModeKindOf = (mode: string | null | undefined): ModeInfo["kind"] =>
  GROUP_RATED_MODES.find((m) => m.id === (mode ?? "playoff-run"))?.kind ?? "1v1";

/** What starting a game of `mode` against `opponent` does, and its button's words. */
export function startCopy(opponent: Opponent, mode: ModeInfo): { note: string; cta: string } {
  if (opponent === "solo") {
    if (mode.kind === "Puzzle")
      return {
        note: "Everyone gets the same puzzle today. Your result moves your puzzle rating.",
        cta: "Play today's puzzle",
      };
    return { note: "Just you against the CPUs. Your best run goes on the standings.", cta: "Play" };
  }
  if (opponent === "cpu") {
    if (mode.kind === "Group")
      return { note: "You and a field of CPU GMs, one at each level from Rookie to Legend.", cta: "Play" };
    return { note: `Starts right away. Coins and your ${mode.name} rating count.`, cta: "Play" };
  }
  if (LIVE_ONLY_MODES.includes(mode.id as GameModeId))
    return opponent === "friend"
      ? {
          note: "Played live: send your friend the link, and the clock starts once you're both in.",
          cta: "Set up the game",
        }
      : {
          note: "Played live: matches you with someone online now; the clock starts once you're both in.",
          cta: "Find a game",
        };
  if (opponent === "friend")
    return mode.kind === "Group"
      ? { note: "Next, pick how many GMs and send them the link.", cta: "Set up the game" }
      : { note: "Next, pick how you'll bid and send your friend the link.", cta: "Set up the game" };
  return mode.kind === "Group"
    ? { note: "Joins the open lobby, or opens one. It starts when it's full.", cta: "Join the lobby" }
    : { note: "Joins an open game of this mode, or opens one. A day a move, rated.", cta: "Find a game" };
}

/** The New game screen, nothing picked. */
export const NEW_GAME_HREF = "/play/new";

/** New game with `vs` (and `mode`, when given) picked: the "New game" button after a game. */
export const newGameHref = (vs: Opponent, mode?: string): string =>
  `${NEW_GAME_HREF}?vs=${vs}${mode ? `&mode=${encodeURIComponent(mode)}` : ""}`;

/** New game with Online picked: where "Online" links go. */
export const ONLINE_HREF = "/play/new?vs=online";

/**
 * New game with "a friend" picked: where every way back from a friend game
 * goes, and where friend games are set up (who to invite, then Start makes
 * the game). The old setup screen's address (/play/friends) sends people here.
 */
export const FRIEND_HREF = "/play/new?vs=friend";

/**
 * The rating a mode's games move, whoever they're against: the mode's id, but
 * The Cut is rated as "gauntlet" and the solo Gauntlet as "solo-gauntlet".
 */
export const modeRatingFormat = (id: string): string =>
  id === "group-gauntlet" ? "gauntlet" : id === "gauntlet" ? "solo-gauntlet" : id;

type RatingBoard = (typeof RATING_BOARDS)[number];

/**
 * The rating boards in the order the Modes tab and New game list their modes:
 * grouped by kind (KIND_ORDER), then in catalog order within each group.
 */
export const RATING_BOARD_GROUPS: { kind: ModeInfo["kind"]; name: string; boards: RatingBoard[] }[] = KIND_ORDER.map(
  (group) => ({
    kind: group.kind,
    name: group.name,
    boards: MODE_CATALOG.filter((m) => m.kind === group.kind)
      .map((m) => RATING_BOARDS.find((b) => b.id === modeRatingFormat(m.id)))
      .filter((b): b is RatingBoard => !!b),
  }),
).filter((group) => group.boards.length > 0);

/** Every rating board, in that order. */
export const RATING_BOARDS_IN_ORDER: RatingBoard[] = RATING_BOARD_GROUPS.flatMap((group) => group.boards);

/** A group mode's Online lobby, or null for a mode played 1v1. */
export function onlineLobbyOf(id: string): GroupLobbyMode | null {
  if (id === "group-gauntlet") return "gauntlet";
  return id === "sealed-list" || id === "read-the-room" || id === "tag-team" ? id : null;
}
