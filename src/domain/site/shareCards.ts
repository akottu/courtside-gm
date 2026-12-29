import playersData from "@/content/players.json";
import { asInPool, CATEGORIES } from "@/domain/players/categories";
import { jerseyColors } from "@/domain/players/jerseyColors";
import { kitSeason } from "@/domain/players/jerseyEras";
import { playerKit, type JerseyKit } from "@/domain/progression/jerseyKits";
import { SERIES_GAMES } from "@/domain/simulation/simulation";
import { jerseyNumber, STARTING_BUDGET, type Player } from "@/domain/types";

/**
 * What the link-preview cards say and show (drawn by src/server/share/arena.tsx): a label, a one- or two-line
 * headline, maybe a big score, a supporting line and a call to action, beside a fan of five jerseys on the court.
 * Built to read at thumbnail size in iMessage, Slack, Discord and X.
 */

export type CardData =
  | { kind: "default" }
  | { kind: "invite"; host: string; category: string; format: string; size?: number; filled?: number; live?: boolean }
  | { kind: "duel-final"; winner: string; loser: string; score: string; category: string; lineup: number[] }
  | { kind: "result"; won: boolean; score: string; opponent: string; category: string; lineup: number[] }
  | { kind: "challenge"; rank: number; of: number; score: string; rating: string; category: string; lineup: number[] }
  | {
      kind: "group-final";
      place: number;
      size: number;
      category: string;
      lineup: number[];
      champion?: string;
      who?: string;
    }
  | {
      kind: "beat-my-lineup";
      creator: string;
      won: boolean;
      score: string;
      rating: string;
      category: string;
      lineup: number[];
    };

export interface CardText {
  /** Small capitals over the headline, or none (the site card). */
  label?: string;
  /** The headline: the first line in white, the second (if any) in amber. */
  lines: [string] | [string, string];
  /** A big score beside nothing else ("4-2"), in the number face. */
  score?: string;
  /** The supporting line under it all. */
  sub?: string;
  /** The button at the bottom left. */
  cta: string;
}

const PLAYERS = playersData as Player[];
const BY_ID = new Map(PLAYERS.map((p) => [p.id, p]));
/** Most players a lineup card shows: a starting five. */
export const CARD_LINEUP = 5;

const poolName = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? "Courtside GM";
const ordinal = (n: number) => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
};
const formatName = (f: string) => (f === "live" ? "Live" : f === "rounds" ? "Round by round" : "Sealed list");

// What a basketball fan would call them: usually the last name, a first initial when two stars share it
// (K. Malone, M. Malone), or the nickname.
const KNOWN_AS: Record<string, string> = {
  "Magic Johnson": "Magic",
  "Shaquille O'Neal": "Shaq",
  "Julius Erving": "Dr. J",
  "Kareem Abdul-Jabbar": "Kareem",
  "Giannis Antetokounmpo": "Giannis",
  "Hakeem Olajuwon": "Hakeem",
  "Wilt Chamberlain": "Wilt",
};
const surname = (name: string) => name.split(" ").slice(1).join(" ") || name;
// Only stars count as a clash: Jordan is Michael even with DeAndre in the game.
const STAR = 85;
const SHARED_SURNAMES = new Set(
  Object.entries(
    PLAYERS.filter((p) => p.rating >= STAR).reduce<Record<string, number>>(
      (acc, p) => ({ ...acc, [surname(p.name)]: (acc[surname(p.name)] ?? 0) + 1 }),
      {},
    ),
  )
    .filter(([, n]) => n > 1)
    .map(([s]) => s),
);
function knownAs(name: string): string {
  if (KNOWN_AS[name]) return KNOWN_AS[name];
  const last = surname(name);
  return SHARED_SURNAMES.has(last) ? `${name[0]}. ${last}` : last;
}

/** A lineup's players (known ids only, at most five), as they were in the pool. */
function lineupPlayers(ids: readonly number[], category: string): Player[] {
  return ids
    .map((id) => BY_ID.get(id))
    .filter((p): p is Player => !!p)
    .slice(0, CARD_LINEUP)
    .map((p) => asInPool(p, category));
}

export interface CardJersey {
  readonly key: string;
  readonly kit: JerseyKit;
  readonly number: string;
}

/** A player's jersey as the game draws it (PlayerSilhouette), or plain team colors where his team has no era kit. */
function playerJersey(p: Player): CardJersey {
  const season = kitSeason(p);
  const number = String(jerseyNumber(p));
  const kit = playerKit(p.teams?.[0], season, `${p.name}|${season ?? ""}`);
  if (kit) return { key: `p${p.id}`, kit, number };
  const look = jerseyColors(p.teams, p.name, undefined, season);
  return {
    key: `p${p.id}`,
    number,
    kit: {
      body: look.body,
      trim: look.trim,
      inner: look.inner,
      pattern: "none",
      wordColor: look.number,
      wordOutline: look.trim,
      num: look.number,
      numOutline: look.numberOutline ?? look.trim,
    },
  };
}

/** A lineup's jerseys, best player first (the card puts the first one in the middle of the fan). */
export function lineupJerseys(ids: readonly number[], category: string): CardJersey[] {
  return lineupPlayers(ids, category)
    .sort((a, b) => b.rating - a.rating)
    .map(playerJersey);
}

/** Five blank jerseys with a question mark: an invite, where nobody has been drafted yet. */
export const MYSTERY_JERSEYS: readonly CardJersey[] = Array.from({ length: CARD_LINEUP }, (_, i) => ({
  key: `mystery${i}`,
  number: "?",
  kit: {
    body: "#262626",
    trim: "#525252",
    pattern: "none",
    wordColor: "#737373",
    wordOutline: "#0A0A0A",
    num: "#A3A3A3",
    numOutline: "#0A0A0A",
  },
}));

/** "Jokic · Curry · Embiid": a lineup by the names fans use, best player first. */
function lineupNames(ids: readonly number[], category: string): string {
  return lineupPlayers(ids, category)
    .sort((a, b) => b.rating - a.rating)
    .map((p) => knownAs(p.name))
    .join(" · ");
}

/** What a card says. The site card (kind "default") has its own words: see src/app/og/home. */
export function cardText(d: CardData): CardText {
  switch (d.kind) {
    case "default":
      return { lines: ["Draft NBA legends.", "Win the series."], cta: "Play free" };
    case "invite": {
      const group = Boolean(d.size);
      const live = d.live ? " · Live" : "";
      return group
        ? {
            label: `${d.size}-GM draft${live}`,
            lines: [`${d.host} wants you`, "in the draft"],
            sub: `${poolName(d.category)} · ${d.filled ?? 1} of ${d.size} seats filled`,
            cta: "Take a seat",
          }
        : {
            label: `Head-to-head${live}`,
            lines: [d.host, "challenged you"],
            sub: `${poolName(d.category)} · ${formatName(d.format)}`,
            cta: "Accept the challenge",
          };
    }
    case "duel-final":
      return {
        label: `Head-to-head · ${poolName(d.category)}`,
        lines: [d.winner, `beat ${d.loser}`],
        score: d.score,
        sub: lineupNames(d.lineup, d.category),
        cta: "Run it back",
      };
    case "result":
      return {
        label: `${poolName(d.category)} · vs ${d.opponent}`,
        lines: [d.won ? "Won the series" : "Lost the series"],
        score: d.score,
        sub: lineupNames(d.lineup, d.category),
        cta: "Beat my lineup",
      };
    case "challenge":
      return {
        label: `Weekly challenge · ${poolName(d.category)}`,
        lines: [`${ordinal(d.rank)} of ${d.of}`, "this week"],
        sub: `${d.score} · power ${d.rating} · same draft for everyone`,
        cta: "Beat me",
      };
    case "group-final":
      return {
        label: `${d.size}-GM draft · ${poolName(d.category)}`,
        lines: d.who
          ? [d.who, "won the draft"]
          : d.place === 1
            ? ["Won the draft", `against ${d.size - 1} GMs`]
            : [`Finished ${ordinal(d.place)}`, `of ${d.size} GMs`],
        sub: d.place !== 1 && d.champion ? `${d.champion} took the title` : lineupNames(d.lineup, d.category),
        cta: "Get in the next one",
      };
    case "beat-my-lineup":
      return {
        label: `Challenge · ${poolName(d.category)}`,
        lines: [`${d.creator} ${d.won ? "won" : "lost"} ${d.score}`, "Beat their lineup?"],
        sub: `Power ${d.rating} · same player pool for you`,
        cta: "Accept the challenge",
      };
  }
}

/** The jerseys a card fans out: the lineup, or blanks for an invite and the site card's own five (null). */
export function cardJerseys(d: CardData): readonly CardJersey[] | null {
  if (d.kind === "default") return null;
  if (d.kind === "invite") return MYSTERY_JERSEYS;
  const jerseys = lineupJerseys(d.lineup, d.category);
  return jerseys.length > 0 ? jerseys : MYSTERY_JERSEYS;
}

/**
 * The headline's size in px: as big as fits the card's left column (about 560px; Bungee, the title style, averages
 * about 0.64em a character), 72 at most, 32 at least. A card with a big score under it tops out lower.
 */
export function headlineSize(lines: readonly string[], withScore: boolean): number {
  const longest = Math.max(1, ...lines.map((l) => l.length));
  const fit = Math.floor(560 / (0.64 * longest));
  return Math.max(32, Math.min(withScore ? 60 : 72, fit));
}

/** Parses the public share link's query string (/share?k=…) into a card. Anything unknown is the site card. */
export function cardFromParams(q: URLSearchParams): CardData {
  const lineup = (q.get("p") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, CARD_LINEUP);
  const cat = (q.get("c") ?? "").slice(0, 32);
  const clip = (s: string | null, n = 24) => (s ?? "").replace(/[\u0000-\u001f]/g, "").slice(0, n);
  switch (q.get("k")) {
    case "result":
      return {
        kind: "result",
        won: q.get("w") === "1",
        score: clip(q.get("s"), 5),
        opponent: clip(q.get("o")) || "CPU",
        category: cat,
        lineup,
      };
    case "challenge":
      return {
        kind: "challenge",
        rank: Math.max(1, Number(q.get("r")) || 1),
        of: Math.max(1, Number(q.get("n")) || 1),
        score: clip(q.get("s"), 8),
        rating: clip(q.get("t"), 5),
        category: cat,
        lineup,
      };
    case "group":
      return {
        kind: "group-final",
        place: Math.max(1, Number(q.get("r")) || 1),
        size: Math.min(8, Math.max(3, Number(q.get("n")) || 3)),
        category: cat,
        lineup,
        champion: clip(q.get("o")) || undefined,
      };
    default:
      return { kind: "default" };
  }
}

/** A shared link's title (the preview's bold line), naming the site where the words don't. */
export function shareTitle(d: CardData): string {
  switch (d.kind) {
    case "invite":
      return d.size
        ? `${d.host} wants you in a ${d.size}-GM draft on Courtside GM`
        : `${d.host} challenged you on Courtside GM`;
    case "duel-final":
      return `${d.winner} beat ${d.loser} ${d.score} on Courtside GM`;
    case "result":
      return `${d.won ? "Won" : "Lost"} ${d.score} vs ${d.opponent} on Courtside GM`;
    case "challenge":
      return `${ordinal(d.rank)} of ${d.of} in this week's Courtside GM challenge`;
    case "group-final":
      return d.who
        ? `${d.who} won a ${d.size}-GM draft on Courtside GM`
        : d.place === 1
          ? `Won a ${d.size}-GM draft on Courtside GM`
          : `Finished ${ordinal(d.place)} of ${d.size} on Courtside GM`;
    case "beat-my-lineup":
      return `${d.creator} ${d.won ? "won" : "lost"} ${d.score}. Can you beat their lineup?`;
    case "default":
      return "Courtside GM: draft NBA legends, win the series";
  }
}

/** A shared link's description: what tapping it gets you. */
export function shareDescription(d: CardData): string {
  const pitch = `A blind-bid NBA draft: $${STARTING_BUDGET}, five legends, then a ${SERIES_GAMES}-game series.`;
  switch (d.kind) {
    case "invite":
      return d.size
        ? `${poolName(d.category)} · ${d.filled ?? 1} of ${d.size} seats filled. ${pitch} Tap to take a seat.`
        : `${poolName(d.category)} · ${formatName(d.format)}. ${pitch} Tap to accept.`;
    case "duel-final":
    case "result":
    case "group-final":
      return `${lineupNames(d.lineup, d.category)}. ${pitch} Think you can beat this lineup?`;
    case "challenge":
      return `Same draft for everyone this week, in ${poolName(d.category)}. ${pitch} Beat my spot on the board.`;
    case "beat-my-lineup":
      return `Same player pool (${poolName(d.category)}), your own draft. ${pitch}`;
    case "default":
      return `${pitch} Free, in your browser.`;
  }
}
