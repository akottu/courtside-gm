/**
 * The home page's weekly features: last week's (Monday to Sunday, Eastern: featuredWeek) standouts in three kinds,
 * each with several categories that reward different things, so one busy player doesn't top them all. The home
 * page rotates through each kind's picks. Everyone featured is paid COINS.FEATURED once per feature
 * (src/server/weeklyFeatures, in the bots job).
 *
 * GMs: one person each, from all his games of the week (any mode; group games are left out).
 * Teams: one drafted team each, from a game its GM won.
 * Games: one head-to-head series each (two GMs; a game against a bot counts if a real person played it).
 *
 * A category nobody qualifies for is left out. Bots are never featured.
 */
import { ROSTER_POSITIONS } from "@/domain/types";
import { weekStartUtc } from "./missions";

/** The week the home page features at `now`: last week, Monday midnight to Monday midnight Eastern. `ref` (its
 *  Monday, "2026-12-21") keys it and its payouts. */
export function featuredWeek(now: Date): { from: Date; to: Date; ref: string } {
  const to = weekStartUtc(now);
  const from = weekStartUtc(new Date(to.getTime() - 12 * 3600_000));
  const ref = new Date(from.getTime() + 12 * 3600_000).toISOString().slice(0, 10);
  return { from, to, ref };
}

/** One side of a featured game. */
export interface FeaturedSide {
  /** Null when this side saved no row (only the other side's row names him). */
  userId: string | null;
  name: string;
  power: number;
}

/** One saved game of the week, as the features need it (src/domain/progression/weekGame builds it from a row). */
export interface WeekGame {
  id: string;
  userId: string;
  /** "standard", "blacktop", "stock-market"…: the mode played, head-to-head or not. */
  mode: string;
  /** The player pool. */
  category: string;
  userWon: boolean;
  /** "4-2", winner's wins first. */
  seriesResult: string;
  playedAt: string;
  /** The CPU level played ("legend"…); null against a person. */
  cpuTier: string | null;
  /** What it did to his online rating; null in an unrated game. */
  ratingChange: number | null;
  /** Against another GM (a person or a bot). */
  h2h: boolean;
  opponentName: string;
  power: number;
  oppPower: number;
  /** The draft's budget and what his five cost. */
  budget: number;
  spent: number;
  roster: { name: string; team: string; season: number | null; positions: string[]; assigned: string }[];
  /** Each game's score, his first. */
  scores: { user: number; opp: number }[];
  /** The series' best single game by one player, either side. */
  topGame: { name: string; pts: number } | null;
  /** His player with the biggest share of his team's points over the series. */
  topShare: { name: string; share: number } | null;
  /** The most paid for one player in the draft, either side. */
  topBid: { name: string; amount: number } | null;
}

export type GmCategory =
  "most-wins" | "best-record" | "biggest-climb" | "legend-slayer" | "mode-explorer" | "penny-pincher" | "pool-hopper";
export type TeamCategory =
  | "strongest"
  | "best-bargain"
  | "underdog"
  | "one-man-army"
  | "time-travelers"
  | "franchise-loyalists"
  | "out-of-position";
export type GameCategory =
  "closest" | "upset" | "strongest-teams" | "comeback" | "best-player-game" | "bidding-war" | "rivalry";

export const GM_CATEGORIES: Record<GmCategory, string> = {
  "most-wins": "Most wins",
  "best-record": "Best record",
  "biggest-climb": "Biggest climb",
  "legend-slayer": "Legend slayer",
  "mode-explorer": "Mode explorer",
  "penny-pincher": "Penny pincher",
  "pool-hopper": "Pool hopper",
};
export const TEAM_CATEGORIES: Record<TeamCategory, string> = {
  strongest: "Strongest team",
  "best-bargain": "Best bargain",
  underdog: "Underdog champs",
  "one-man-army": "One-man army",
  "time-travelers": "Time travelers",
  "franchise-loyalists": "Franchise loyalists",
  "out-of-position": "Out of position",
};
export const GAME_CATEGORIES: Record<GameCategory, string> = {
  closest: "Closest series",
  upset: "Biggest upset",
  "strongest-teams": "Strongest teams",
  comeback: "Biggest comeback",
  "best-player-game": "Best game by a player",
  "bidding-war": "Bidding war",
  rivalry: "Rivalry",
};

/** Best record needs this many series. */
export const BEST_RECORD_MIN = 10;

export interface FeaturedGmPick {
  category: GmCategory;
  userId: string;
  /** "31 wins", "24-3", "+212". */
  stat: string;
  /** One line on how. */
  detail: string;
}

export interface FeaturedTeamPick {
  category: TeamCategory;
  gameId: string;
  userId: string;
  stat: string;
  detail: string;
  power: number;
  mode: string;
  /** The player pool. */
  pool: string;
  roster: { name: string; season: number | null; position: string }[];
}

export interface FeaturedGamePick {
  category: GameCategory;
  gameId: string;
  winner: FeaturedSide;
  loser: FeaturedSide;
  seriesResult: string;
  detail: string;
  mode: string;
  pool: string;
  /** The real people who played it: the ones it pays. */
  people: string[];
}

export interface WeeklyFeatures {
  /** The featured week's Monday ("2026-12-21"). */
  week: string;
  gms: FeaturedGmPick[];
  teams: FeaturedTeamPick[];
  games: FeaturedGamePick[];
}

/** How a player pool leans: a pool mostly from one or two franchises (a team's legends, a rivalry, the dynasties)
 *  or missing a position (guards only, big men) makes Franchise loyalists or Out of position too easy, so its games
 *  don't count for them. */
export interface PoolLean {
  /** Half the pool or more is from its two biggest teams. */
  oneTeam: boolean;
  /** Under 5% of the pool can play one of the five positions. */
  onePosition: boolean;
}

/** How the pool `entries` leans (PoolLean). */
export function poolLean(entries: readonly { team: string; positions: readonly string[] }[]): PoolLean {
  if (entries.length === 0) return { oneTeam: false, onePosition: false };
  const teams = new Map<string, number>();
  const positions = new Map<string, number>();
  for (const e of entries) {
    teams.set(e.team, (teams.get(e.team) ?? 0) + 1);
    for (const p of Array.from(new Set(e.positions))) positions.set(p, (positions.get(p) ?? 0) + 1);
  }
  const [first = 0, second = 0] = Array.from(teams.values()).sort((x, y) => y - x);
  const fewest = Math.min(...ROSTER_POSITIONS.map((p) => positions.get(p) ?? 0));
  return { oneTeam: (first + second) / entries.length >= 0.5, onePosition: fewest / entries.length < 0.05 };
}

const one = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** The best of `items` by `score` (higher first), `tie` breaking ties, then the latest game; null when none score
 *  above zero. */
function best<T>(items: readonly T[], score: (t: T) => number, tie: (a: T, b: T) => number = () => 0): T | null {
  let top: T | null = null;
  let topScore = 0;
  for (const t of items) {
    const s = score(t);
    if (!(s > 0)) continue;
    if (!top || s > topScore || (s === topScore && tie(t, top) < 0)) {
      top = t;
      topScore = s;
    }
  }
  return top;
}

interface GmWeek {
  userId: string;
  games: WeekGame[];
  wins: WeekGame[];
}

/** The week's featured GMs. */
export function pickFeaturedGms(games: readonly WeekGame[], isBot: (id: string) => boolean): FeaturedGmPick[] {
  const byGm = new Map<string, GmWeek>();
  for (const g of games) {
    if (isBot(g.userId)) continue;
    const w = byGm.get(g.userId) ?? { userId: g.userId, games: [], wins: [] };
    w.games.push(g);
    if (g.userWon) w.wins.push(g);
    byGm.set(g.userId, w);
  }
  const gms = Array.from(byGm.values());
  const losses = (w: GmWeek) => w.games.length - w.wins.length;
  const pct = (w: GmWeek) => w.wins.length / w.games.length;
  const distinct = (w: GmWeek, key: (g: WeekGame) => string) => new Set(w.wins.map(key)).size;
  const climb = (w: GmWeek) => w.games.reduce((s, g) => s + (g.h2h ? (g.ratingChange ?? 0) : 0), 0);
  const legend = (w: GmWeek) => w.wins.filter((g) => !g.h2h && g.cpuTier === "legend").length;
  const saved = (w: GmWeek) => w.wins.reduce((s, g) => s + Math.max(0, g.budget - g.spent), 0);
  const picks: FeaturedGmPick[] = [];
  const add = (category: GmCategory, w: GmWeek | null, stat: (w: GmWeek) => string, detail: (w: GmWeek) => string) => {
    if (w) picks.push({ category, userId: w.userId, stat: stat(w), detail: detail(w) });
  };
  const record = (w: GmWeek) => `${w.wins.length}-${losses(w)}`;
  add(
    "most-wins",
    best(
      gms,
      (w) => w.wins.length,
      (a, b) => pct(b) - pct(a),
    ),
    (w) => one(w.wins.length, "win"),
    (w) => `${record(w)} on the week`,
  );
  add(
    "best-record",
    best(
      gms.filter((w) => w.games.length >= BEST_RECORD_MIN),
      pct,
      (a, b) => b.wins.length - a.wins.length,
    ),
    record,
    (w) => `Won ${Math.round(pct(w) * 100)}% of ${w.games.length} series`,
  );
  add(
    "biggest-climb",
    best(gms, climb),
    (w) => signed(climb(w)),
    () => "Online rating gained",
  );
  add(
    "legend-slayer",
    best(gms, legend),
    (w) => one(legend(w), "win"),
    () => "Against the Legend CPU",
  );
  add(
    "mode-explorer",
    best(gms, (w) => (distinct(w, (g) => g.mode) >= 2 ? distinct(w, (g) => g.mode) : 0)),
    (w) =>
      one(
        distinct(w, (g) => g.mode),
        "mode",
      ),
    () => "Won in that many different modes",
  );
  add(
    "penny-pincher",
    best(gms, saved, (a, b) => b.wins.length - a.wins.length),
    (w) => `$${saved(w)} left`,
    (w) => `Unspent across ${one(w.wins.length, "win")}`,
  );
  add(
    "pool-hopper",
    best(gms, (w) => (distinct(w, (g) => g.category) >= 2 ? distinct(w, (g) => g.category) : 0)),
    (w) =>
      one(
        distinct(w, (g) => g.category),
        "pool",
      ),
    () => "Won in that many different pools",
  );
  return picks;
}

/** The positions a slot takes: its own (PG…C), or for Blacktop's three slots the positions that fit them
 *  (src/domain/modes/blacktop). A slot it doesn't know takes none, so it never counts as out of position. */
const BLACKTOP_FITS: Record<string, readonly string[]> = { Guard: ["PG", "SG"], Wing: ["SF"], Big: ["PF", "C"] };
const slotFits = (slot: string): readonly string[] =>
  BLACKTOP_FITS[slot] ?? ((ROSTER_POSITIONS as readonly string[]).includes(slot) ? [slot] : []);
const outOfPosition = (g: WeekGame) =>
  g.roster.filter((p) => {
    const fits = slotFits(p.assigned);
    return fits.length > 0 && !fits.some((pos) => p.positions.includes(pos));
  }).length;
const eraSpan = (g: WeekGame) => {
  const seasons = g.roster.map((p) => p.season).filter((s): s is number => typeof s === "number");
  return seasons.length >= 2 ? Math.max(...seasons) - Math.min(...seasons) : 0;
};
const sameTeam = (g: WeekGame): { team: string; count: number } => {
  const counts = new Map<string, number>();
  for (const p of g.roster) if (p.team) counts.set(p.team, (counts.get(p.team) ?? 0) + 1);
  let top = { team: "", count: 0 };
  counts.forEach((count, team) => {
    if (count > top.count) top = { team, count };
  });
  return top;
};

/** The week's featured teams, each a different game. `lean` says how each player pool leans (poolLean). */
export function pickFeaturedTeams(
  games: readonly WeekGame[],
  isBot: (id: string) => boolean,
  lean: (pool: string) => PoolLean,
): FeaturedTeamPick[] {
  const wins = games.filter((g) => g.userWon && !isBot(g.userId) && g.roster.length > 0);
  const used = new Set<string>();
  const picks: FeaturedTeamPick[] = [];
  const later = (a: WeekGame, b: WeekGame) => b.playedAt.localeCompare(a.playedAt);
  const add = (
    category: TeamCategory,
    pool: readonly WeekGame[],
    score: (g: WeekGame) => number,
    stat: (g: WeekGame) => string,
    detail: (g: WeekGame) => string,
  ) => {
    const g = best(
      pool.filter((x) => !used.has(x.id)),
      score,
      later,
    );
    if (!g) return;
    used.add(g.id);
    picks.push({
      category,
      gameId: g.id,
      userId: g.userId,
      stat: stat(g),
      detail: detail(g),
      power: g.power,
      mode: g.mode,
      pool: g.category,
      roster: g.roster.map((p) => ({ name: p.name, season: p.season, position: p.assigned })),
    });
  };
  const won = (g: WeekGame) => `Won ${g.seriesResult}`;
  add(
    "strongest",
    wins,
    (g) => g.power,
    (g) => g.power.toFixed(1),
    won,
  );
  add(
    "best-bargain",
    wins.filter((g) => g.budget > 0 && g.spent * 2 <= g.budget),
    (g) => g.power,
    (g) => `${g.power.toFixed(1)} for $${g.spent}`,
    (g) => `Half the $${g.budget} budget or less`,
  );
  add(
    "underdog",
    wins,
    (g) => Math.round((g.oppPower - g.power) * 10) / 10,
    (g) => `−${(g.oppPower - g.power).toFixed(1)}`,
    (g) => `Won ${g.seriesResult} with less power`,
  );
  add(
    "one-man-army",
    wins,
    (g) => g.topShare?.share ?? 0,
    (g) => `${Math.round((g.topShare?.share ?? 0) * 100)}%`,
    (g) => `${g.topShare?.name ?? ""}'s share of the points`,
  );
  add(
    "time-travelers",
    wins,
    eraSpan,
    (g) => one(eraSpan(g), "year"),
    (g) => {
      const seasons = g.roster.map((p) => p.season).filter((s): s is number => typeof s === "number");
      return `Seasons ${Math.min(...seasons)} to ${Math.max(...seasons)}`;
    },
  );
  add(
    "franchise-loyalists",
    wins.filter((g) => !lean(g.category).oneTeam),
    (g) => (sameTeam(g).count >= 3 ? sameTeam(g).count : 0),
    (g) => `${sameTeam(g).count} ${sameTeam(g).team}`,
    () => "From one franchise",
  );
  add(
    "out-of-position",
    wins.filter((g) => !lean(g.category).onePosition),
    outOfPosition,
    (g) => `${outOfPosition(g)} of ${g.roster.length}`,
    () => "Playing out of position, and still won",
  );
  return picks;
}

/** One head-to-head series: both sides' rows paired (they're saved at the same instant). */
interface Series {
  game: {
    /** The saved game to link to: the winner's row if he's a real person, else the loser's. */
    gameId: string;
    winner: FeaturedSide;
    loser: FeaturedSide;
    seriesResult: string;
    games: number;
    /** The points between the two sides over the whole series. */
    margin: number;
    /** The rating the winner gained (0 in an unrated game). */
    gain: number;
    mode: string;
    category: string;
    playedAt: string;
    people: string[];
  };
  /** The winner's view of the scores, game by game. */
  scores: { winner: number; loser: number }[];
  topGame: WeekGame["topGame"];
  topBid: WeekGame["topBid"];
  /** The two sides, by name, in a fixed order: a rivalry's key. */
  pair: string;
}

/** Pairs the week's head-to-head rows into series. A series no real person played, or two series saved at the same
 *  instant, are left out. */
function seriesOf(
  rows: readonly WeekGame[],
  nameOf: (id: string) => string | undefined,
  isBot: (id: string) => boolean,
): Series[] {
  const byInstant = new Map<string, WeekGame[]>();
  for (const r of rows) {
    if (!r.h2h) continue;
    byInstant.set(r.playedAt, [...(byInstant.get(r.playedAt) ?? []), r]);
  }
  const out: Series[] = [];
  byInstant.forEach((sides) => {
    if (sides.length > 2) return;
    const winRow = sides.find((s) => s.userWon);
    const loseRow = sides.find((s) => !s.userWon);
    if (sides.length === 2 && (!winRow || !loseRow)) return;
    const people = sides.map((s) => s.userId).filter((id) => !isBot(id));
    if (people.length === 0) return;
    const row = (winRow ?? loseRow)!;
    const side = (own: WeekGame | undefined, other: WeekGame | undefined): FeaturedSide =>
      own
        ? { userId: own.userId, name: nameOf(own.userId) ?? other?.opponentName ?? "GM", power: own.power }
        : { userId: null, name: other!.opponentName, power: other!.oppPower };
    const winner = side(winRow, loseRow);
    const loser = side(loseRow, winRow);
    const linked = winRow && !isBot(winRow.userId) ? winRow : (loseRow ?? winRow)!;
    const flip = !row.userWon;
    const scores = row.scores.map((s) => (flip ? { winner: s.opp, loser: s.user } : { winner: s.user, loser: s.opp }));
    const gain = winRow ? Math.max(0, winRow.ratingChange ?? 0) : Math.max(0, -(row.ratingChange ?? 0));
    out.push({
      game: {
        gameId: linked.id,
        winner,
        loser,
        seriesResult: row.seriesResult,
        games: scores.length,
        margin: scores.reduce((s, g) => s + Math.abs(g.winner - g.loser), 0),
        gain,
        mode: row.mode,
        category: row.category,
        playedAt: row.playedAt,
        people,
      },
      scores,
      topGame: [winRow?.topGame, loseRow?.topGame].reduce<WeekGame["topGame"]>(
        (a, b) => (b && (!a || b.pts > a.pts) ? b : a),
        null,
      ),
      topBid: [winRow?.topBid, loseRow?.topBid].reduce<WeekGame["topBid"]>(
        (a, b) => (b && (!a || b.amount > a.amount) ? b : a),
        null,
      ),
      pair: [winner.name, loser.name].sort().join(" | "),
    });
  });
  return out;
}

/** How far down the series' winner came back from: 3 from 0-3, 2 from 1-3; 0 when he was never three losses down
 *  with one win or fewer. */
function comebackFrom(s: Series): number {
  let w = 0;
  let l = 0;
  let from = 0;
  for (const g of s.scores) {
    if (g.winner > g.loser) w++;
    else l++;
    if (l === 3 && w <= 1) from = Math.max(from, 3 - w);
  }
  return from;
}

/** The week's featured games, each a different series. */
export function pickFeaturedGamesWeek(
  rows: readonly WeekGame[],
  nameOf: (id: string) => string | undefined,
  isBot: (id: string) => boolean,
): FeaturedGamePick[] {
  const all = seriesOf(rows, nameOf, isBot);
  const used = new Set<string>();
  const picks: FeaturedGamePick[] = [];
  const latest = (a: Series, b: Series) => b.game.playedAt.localeCompare(a.game.playedAt);
  const power = (s: Series) => s.game.winner.power + s.game.loser.power;
  const add = (category: GameCategory, pick: Series | null, detail: (s: Series) => string) => {
    if (!pick) return;
    used.add(pick.game.gameId);
    const g = pick.game;
    picks.push({
      category,
      gameId: g.gameId,
      winner: g.winner,
      loser: g.loser,
      seriesResult: g.seriesResult,
      detail: detail(pick),
      mode: g.mode,
      pool: g.category,
      people: g.people,
    });
  };
  const left = () => all.filter((s) => !used.has(s.game.gameId));
  // Closest: the longest series, then the fewest points apart, then the strongest teams.
  add(
    "closest",
    best(left(), (s) => s.game.games * 10_000 - s.game.margin, latest),
    (s) => `${s.game.games} games, ${s.game.margin} points apart`,
  );
  add(
    "upset",
    best(left(), (s) => s.game.gain, latest),
    (s) => `+${s.game.gain} rating for the winner`,
  );
  add("strongest-teams", best(left(), power, latest), (s) =>
    [s.game.winner.power.toFixed(1), "vs", s.game.loser.power.toFixed(1), "team power"].join(" "),
  );
  add(
    "comeback",
    best(left(), comebackFrom, latest),
    (s) => `Came back from ${comebackFrom(s) === 3 ? "0-3" : "1-3"} down`,
  );
  add(
    "best-player-game",
    best(left(), (s) => s.topGame?.pts ?? 0, latest),
    (s) => `${s.topGame?.name ?? ""} scored ${s.topGame?.pts ?? 0} in one game`,
  );
  add(
    "bidding-war",
    best(left(), (s) => s.topBid?.amount ?? 0, latest),
    (s) => `$${s.topBid?.amount ?? 0} for ${s.topBid?.name ?? ""}`,
  );
  // Rivalry: the two GMs who met most (twice or more); their closest series.
  const meetings = new Map<string, number>();
  for (const s of all) meetings.set(s.pair, (meetings.get(s.pair) ?? 0) + 1);
  add(
    "rivalry",
    best(
      left().filter((s) => (meetings.get(s.pair) ?? 0) >= 2),
      (s) => (meetings.get(s.pair) ?? 0) * 1_000_000 + s.game.games * 10_000 - s.game.margin,
      latest,
    ),
    (s) => `Met ${meetings.get(s.pair)} times this week`,
  );
  return picks;
}

/** Who a featured person is, as the home page shows him. */
export interface FeaturedPerson {
  name: string;
  avatarUrl: string | null;
  /** His GM nickname ("NINETY EIGHT WATCH"), if he has one. */
  title: string | null;
}

/** A week's features as saved for the home page (the weekly_features table): the picks, and each featured
 *  person's name, picture and nickname, so the page needs no other lookup. */
export interface ShownFeatures extends WeeklyFeatures {
  people: Record<string, FeaturedPerson>;
}
