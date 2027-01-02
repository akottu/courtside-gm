/**
 * The group modes, one GroupModeDef each in GROUP_MODE_DEFS: what the server, the group screen and New game read
 * about a mode instead of asking which one it is (architecture-standards §8). Its names and the lobby's words, who
 * can play and how many, the draft's format, how places and ratings are settled, and how it's started against CPU
 * GMs. A new group mode is its id in GroupMode and its entry here: the `satisfies` below makes a missing one a type
 * error. Each mode's rules stay in its own file (groupDraft, groupGauntlet, groupRoundRobin, tagTeam).
 */
import { GROUP_MAX, GROUP_MIN, ONLINE_GROUP_SIZE, ROOM_MIN } from "./groupDraft";
import { GROUP_RATING_KEYS } from "./groupRatings";
import type { MatchFormat } from "./pvp";
import { TAG_ONLINE_SIZE, TAG_TEAM_BUDGET } from "./tagTeam";

export type GroupMode = "playoff-run" | "gauntlet" | "sealed-list" | "read-the-room" | "tag-team";

/** How starting a mode against CPU GMs asks the server (src/server/groupOps). */
export interface VsCpusStart {
  op: "cut_vs_cpus" | "tag_vs_cpus" | "sealed_vs_cpus";
  /** The mode goes with the request (Sealed List and Read the Room share one). */
  withMode: boolean;
}

export interface GroupModeDef {
  id: GroupMode;
  /** Its name: "The Cut", "Sealed List". */
  name: string;
  /** How a host is told someone joined: "… joined your game of The Cut". */
  yourGame: string;
  /** How an invite reads: "You're invited to The Cut", "… to a Sealed List". */
  invitedTo: string;
  /** The lobby's header, before the pool. */
  lobbyTag: string;
  /** The home page's line when it's your move: "The Cut · your round is up". */
  yourMove: string;
  /** The look (name, icon, colour) the home page shows it with (src/components/home/modeInfo). */
  lookId: string;
  /** The mode's id for unlocking and New game (src/domain/modes/catalog). */
  unlockId: string;
  /**
   * Everyone drafts against the same CPU each round and the lowest is cut (The Cut: src/domain/pvp/groupGauntlet),
   * or everyone drafts against each other from one pool.
   */
  kind: "elimination" | "draft";
  /** How many an Online lobby seats; null for a mode nobody hosts (Playoff Run is played against CPUs only). */
  onlineSize: number | null;
  /** The fewest GMs a game takes. */
  minGMs: number;
  /** Everyone drafts five from one pool, so the pool's size caps the GMs. */
  sharesPool: boolean;
  /** Without a pool chosen, each round is a random pool. */
  randomPools: boolean;
  /** The GMs sit on two teams, each drafting one shared roster (src/domain/pvp/tagTeam). */
  teams: boolean;
  /** The bids are blind and the middle one wins (Read the Room). */
  medianBid: boolean;
  /** The places are final as the finish gives them (a round robin, or the teams' result), not a bracket's rounds. */
  placesAsGiven: boolean;
  /** The rating it moves (src/domain/pvp/groupRatings). */
  ratingKey: (typeof GROUP_RATING_KEYS)[keyof typeof GROUP_RATING_KEYS];
  /** The format it's drafted in, for the one asked for (Sealed List is only ever sealed lists). */
  format(asked: MatchFormat): MatchFormat;
  /** The lobby's words on the game, for a game of `size` GMs. */
  lobbyPitch(size: number): string;
  /** The lobby's words on how bidding goes, after the format's, or "". */
  biddingNote: string;
  /** The lobby's words on how the game is decided, or "". */
  finishNote: string;
  /** A tied bid, on the sealed list screen. */
  tieRule: string;
  /** What's said when the size asked for is out of range; the pool's range otherwise. */
  sizeMessage?: string;
  /** Starting it against CPU GMs straight away; null when New game can't. */
  vsCpus: VsCpusStart | null;
}

const sharedPool = (size: number) => `One shared pool of ${size * 5}. `;
const ONE_AT_A_TIME = (asked: MatchFormat): MatchFormat => (asked === "live" ? "live" : "rounds");
const ASKED = (asked: MatchFormat): MatchFormat => asked;
const BRACKET =
  "Then the teams play a seeded playoff bracket, and ratings move between the people here by how far they get.";
const PRIORITY_TIE = "A tie goes to whoever is highest on the tie priority list, who then drops to the bottom of it.";

export const GROUP_MODE_DEFS = {
  "playoff-run": {
    id: "playoff-run",
    name: "Playoff Run",
    yourGame: "Playoff Run",
    invitedTo: "a Playoff Run",
    lobbyTag: "🏆 Playoff Run · ",
    yourMove: "Playoff Run · group draft",
    lookId: "playoff-run",
    unlockId: "playoff-run",
    kind: "draft",
    onlineSize: null,
    minGMs: GROUP_MIN,
    sharesPool: true,
    randomPools: false,
    teams: false,
    medianBid: false,
    placesAsGiven: false,
    ratingKey: GROUP_RATING_KEYS.playoff,
    format: ASKED,
    lobbyPitch: sharedPool,
    biddingNote: "",
    finishNote: BRACKET,
    tieRule: PRIORITY_TIE,
    vsCpus: null,
  },
  gauntlet: {
    id: "gauntlet",
    name: "The Cut",
    yourGame: "game of The Cut",
    invitedTo: "The Cut",
    lobbyTag: "✂️ The Cut · ",
    yourMove: "The Cut · your round is up",
    lookId: "cut",
    unlockId: "group-gauntlet",
    kind: "elimination",
    onlineSize: ONLINE_GROUP_SIZE,
    minGMs: GROUP_MIN,
    sharesPool: false,
    randomPools: true,
    teams: false,
    medianBid: false,
    placesAsGiven: false,
    ratingKey: GROUP_RATING_KEYS.gauntlet,
    format: ASKED,
    lobbyPitch: sharedPool,
    biddingNote: "",
    finishNote: BRACKET,
    tieRule: PRIORITY_TIE,
    sizeMessage: `The Cut takes ${GROUP_MIN} to ${GROUP_MAX} GMs.`,
    vsCpus: { op: "cut_vs_cpus", withMode: false },
  },
  "sealed-list": {
    id: "sealed-list",
    name: "Sealed List",
    yourGame: "Sealed List",
    invitedTo: "a Sealed List",
    lobbyTag: "📝 Sealed List · ",
    yourMove: "Sealed List · group draft",
    lookId: "sealed-list",
    unlockId: "sealed-list",
    kind: "draft",
    onlineSize: ONLINE_GROUP_SIZE,
    minGMs: GROUP_MIN,
    sharesPool: true,
    randomPools: false,
    teams: false,
    medianBid: false,
    placesAsGiven: true,
    ratingKey: GROUP_RATING_KEYS.sealed,
    format: () => "sealed",
    lobbyPitch: sharedPool,
    biddingNote: "",
    finishNote:
      "Then every team plays every other in a best-of-7: most series won takes it, point differential breaks ties. Ratings move between the people here by where they finish.",
    tieRule: PRIORITY_TIE,
    vsCpus: { op: "sealed_vs_cpus", withMode: true },
  },
  "read-the-room": {
    id: "read-the-room",
    name: "Read the Room",
    yourGame: "Read the Room",
    invitedTo: "a Read the Room",
    lobbyTag: "🎯 Read the Room · ",
    yourMove: "Read the Room · group draft",
    lookId: "read-the-room",
    unlockId: "read-the-room",
    kind: "draft",
    onlineSize: ONLINE_GROUP_SIZE,
    minGMs: ROOM_MIN,
    sharesPool: true,
    randomPools: false,
    teams: false,
    medianBid: true,
    placesAsGiven: false,
    ratingKey: GROUP_RATING_KEYS.room,
    format: ONE_AT_A_TIME,
    lobbyPitch: sharedPool,
    biddingNote:
      "Everyone bids blind, and the middle bid wins, not the highest (the lower middle one on an even count); a tie there goes to whoever has more money left. Every bid is shown before the next player. ",
    finishNote: BRACKET,
    tieRule: "A tie at the median goes to whoever has more money left, then the tie priority list.",
    vsCpus: { op: "sealed_vs_cpus", withMode: true },
  },
  "tag-team": {
    id: "tag-team",
    name: "Tag Team",
    yourGame: "Tag Team",
    invitedTo: "a Tag Team",
    lobbyTag: "🤝 Tag Team · ",
    yourMove: "Tag Team · your team's bid",
    lookId: "tag-team",
    unlockId: "tag-team",
    kind: "draft",
    onlineSize: TAG_ONLINE_SIZE,
    minGMs: GROUP_MIN,
    sharesPool: false,
    randomPools: false,
    teams: true,
    medianBid: false,
    placesAsGiven: true,
    ratingKey: GROUP_RATING_KEYS.tag,
    format: ONE_AT_A_TIME,
    lobbyPitch: () =>
      `Two teams, one shared 5-man roster each. Every team gets $${TAG_TEAM_BUDGET}, split evenly between its GMs. Players come up one at a time: each GM bids from their own share, and your team\u2019s bid is your bids added together. The higher team total wins, and each GM pays only what they put in. You see your teammates\u2019 bids as they go in; talk it over in your team\u2019s chat, then the teams play a best-of-7.`,
    biddingNote: "",
    finishNote: "",
    tieRule: PRIORITY_TIE,
    vsCpus: { op: "tag_vs_cpus", withMode: false },
  },
} satisfies Record<GroupMode, GroupModeDef & { id: GroupMode }>;

/** A group game's mode: rows from before modes (and anything unknown) are Playoff Runs. */
export const groupModeOf = (mode: string | null | undefined): GroupMode =>
  mode && Object.hasOwn(GROUP_MODE_DEFS, mode) ? (mode as GroupMode) : "playoff-run";

/** A group game's mode, as its def. */
export const groupModeDef = (mode: string | null | undefined): GroupModeDef => GROUP_MODE_DEFS[groupModeOf(mode)];

/** The group mode a New game id starts ("group-gauntlet" is The Cut), or null for one that isn't a group mode. */
export const groupModeForUnlock = (unlockId: string): GroupModeDef | null =>
  Object.values(GROUP_MODE_DEFS).find((d: GroupModeDef) => d.unlockId === unlockId) ?? null;
