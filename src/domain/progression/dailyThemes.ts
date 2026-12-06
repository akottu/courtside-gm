import type { Player } from "@/domain/types";
import { poolEntryToPlayer } from "@/domain/types";
import { allPoolIds, getPoolEntries, poolSize } from "@/domain/players/pools";
import { poolDisplayInfo } from "./poolUnlocks";

export interface DailyTheme {
  id: string;
  name: string;
  description: string;
  emoji: string;
  /** Team pools: the team's three colours, for its badge (main, second, trim). */
  colors?: [string, string, string];
  /** If true, this theme only appears in the daily rotation, not as a decade pool on the CPU page. */
  dailyOnly?: boolean;
}

/**
 * All available themed pools. Each corresponds to a pool file in src/content/pools/.
 */
export const THEMES: DailyTheme[] = [
  // Team legends
  {
    id: "lakers-legends",
    name: "Lakers Legends",
    emoji: "💜",
    description: "Every player who wore the purple and gold.",
    colors: ["#552583", "#FDB927", "#FFFFFF"],
  },
  {
    id: "celtics-legends",
    name: "Celtics Legends",
    emoji: "☘️",
    description: "The banners hang heavy in Boston.",
    colors: ["#007A33", "#BA9653", "#FFFFFF"],
  },
  {
    id: "bulls-legends",
    name: "Bulls Legends",
    emoji: "🐂",
    description: "From MJ to DRose — the best to wear the red.",
    colors: ["#CE1141", "#000000", "#FFFFFF"],
  },
  {
    id: "warriors-legends",
    name: "Warriors Legends",
    emoji: "🌉",
    description: "Dub Nation's finest, from Wilt to Steph.",
    colors: ["#1D428A", "#FFC72C", "#FFFFFF"],
  },
  {
    id: "knicks-legends",
    name: "Knicks Legends",
    emoji: "🗽",
    description: "The best to play at MSG.",
    colors: ["#006BB6", "#F58426", "#BEC0C2"],
  },
  {
    id: "heat-legends",
    name: "Heat Culture",
    emoji: "🔥",
    description: "The best of Heat culture.",
    colors: ["#98002E", "#F9A01B", "#000000"],
  },
  {
    id: "sixers-legends",
    name: "Sixers Legends",
    emoji: "🔔",
    description: "Trust the process — and the legends who came before it.",
    colors: ["#006BB6", "#ED174C", "#FFFFFF"],
  },
  {
    id: "rockets-legends",
    name: "Rockets Legends",
    emoji: "🚀",
    description: "Houston, we have legends.",
    colors: ["#CE1141", "#C4CED4", "#000000"],
  },
  {
    id: "suns-legends",
    name: "Suns Legends",
    emoji: "☀️",
    description: "The Valley's finest — still chasing that ring.",
    colors: ["#1D1160", "#E56020", "#F9AD1B"],
  },
  {
    id: "mavs-legends",
    name: "Mavericks Legends",
    emoji: "🐴",
    description: "Dallas's best, from Dirk to Luka.",
    colors: ["#00538C", "#B8C4CA", "#002B5E"],
  },
  {
    id: "spurs-legends",
    name: "Spurs Legends",
    emoji: "⚙️",
    description: "Fundamental basketball — Duncan, Robinson, and the dynasty.",
    colors: ["#000000", "#C4CED4", "#FFFFFF"],
  },
  {
    id: "bucks-legends",
    name: "Bucks Legends",
    emoji: "🦌",
    description: "From Kareem to Giannis — Milwaukee's finest.",
    colors: ["#00471B", "#EEE1C6", "#0077C0"],
  },
  {
    id: "hawks-legends",
    name: "Hawks Legends",
    emoji: "🦅",
    description: "From Pettit to Nique to Trae: Atlanta's best, St. Louis years included.",
    colors: ["#E03A3E", "#C1D32F", "#FFFFFF"],
  },
  {
    id: "nets-legends",
    name: "Nets Legends",
    emoji: "🌉",
    description: "Dr. J's ABA champions to Brooklyn's stars.",
    colors: ["#000000", "#FFFFFF", "#777D84"],
  },
  {
    id: "hornets-legends",
    name: "Hornets Legends",
    emoji: "🐝",
    description: "Charlotte's best, Hornets and Bobcats years alike.",
    colors: ["#1D1160", "#00788C", "#A1A1A4"],
  },
  {
    id: "cavs-legends",
    name: "Cavaliers Legends",
    emoji: "⚔️",
    description: "LeBron, Mark Price and the best of Cleveland.",
    colors: ["#860038", "#FDBB30", "#041E42"],
  },
  {
    id: "nuggets-legends",
    name: "Nuggets Legends",
    emoji: "⛏️",
    description: "Mile High's finest, from David Thompson to Jokic.",
    colors: ["#0E2240", "#FEC524", "#8B2131"],
  },
  {
    id: "pistons-legends",
    name: "Pistons Legends",
    emoji: "🔧",
    description: "Bad Boys, Goin' to Work, and everyone in between.",
    colors: ["#C8102E", "#1D42BA", "#FFFFFF"],
  },
  {
    id: "pacers-legends",
    name: "Pacers Legends",
    emoji: "🏎️",
    description: "Reggie, the ABA dynasty and Indiana's best.",
    colors: ["#002D62", "#FDBB30", "#BEC0C2"],
  },
  {
    id: "clippers-legends",
    name: "Clippers Legends",
    emoji: "⛵",
    description: "Lob City and the Buffalo Braves before it.",
    colors: ["#C8102E", "#1D428A", "#FFFFFF"],
  },
  {
    id: "grizzlies-legends",
    name: "Grizzlies Legends",
    emoji: "🐻",
    description: "Grit and grind, from Vancouver to Memphis.",
    colors: ["#5D76A9", "#12173F", "#F5B112"],
  },
  {
    id: "wolves-legends",
    name: "Timberwolves Legends",
    emoji: "🐺",
    description: "KG, Ant and the best of Minnesota.",
    colors: ["#0C2340", "#236192", "#78BE20"],
  },
  {
    id: "pelicans-legends",
    name: "Pelicans Legends",
    emoji: "🦩",
    description: "New Orleans' best, from CP3's Hornets to Zion.",
    colors: ["#0C2340", "#C8102E", "#85714D"],
  },
  {
    id: "thunder-legends",
    name: "Thunder Legends",
    emoji: "⚡",
    description: "Thunder and SuperSonics: Seattle's legends and OKC's.",
    colors: ["#007AC1", "#EF3B24", "#FDBB30"],
  },
  {
    id: "magic-legends",
    name: "Magic Legends",
    emoji: "🪄",
    description: "Shaq, Penny, T-Mac, Dwight: Orlando's best.",
    colors: ["#0077C0", "#C4CED4", "#000000"],
  },
  {
    id: "blazers-legends",
    name: "Trail Blazers Legends",
    emoji: "🌲",
    description: "Rip City, from Walton to Dame.",
    colors: ["#E03A3E", "#000000", "#FFFFFF"],
  },
  {
    id: "kings-legends",
    name: "Kings Legends",
    emoji: "👑",
    description: "The Big O's Royals to the Greatest Show on Court.",
    colors: ["#5A2D81", "#63727A", "#FFFFFF"],
  },
  {
    id: "raptors-legends",
    name: "Raptors Legends",
    emoji: "🦖",
    description: "Vince, Lowry, Kawhi: the North's best.",
    colors: ["#CE1141", "#000000", "#A1A1A4"],
  },
  {
    id: "jazz-legends",
    name: "Jazz Legends",
    emoji: "🎷",
    description: "Stockton to Malone, and the rest of Utah's best.",
    colors: ["#002B5C", "#F9A01B", "#00471B"],
  },
  {
    id: "wizards-legends",
    name: "Wizards Legends",
    emoji: "🧙",
    description: "Bullets and Wizards: Unseld, Hayes and Agent Zero.",
    colors: ["#002B5C", "#E31837", "#C4CED4"],
  },

  // Accolade-based
  {
    id: "no-rings",
    name: "No Rings Club",
    emoji: "💍",
    description: "All-time greats who never won it all. Can you build a team that would?",
  },
  {
    id: "champions",
    name: "Champions Only",
    emoji: "🏆",
    description: "Every player here has a ring. Most have more than one.",
  },
  { id: "dynasty", name: "Dynasty Members", emoji: "👑", description: "Three or more rings. The elite of the elite." },

  // Position-based
  {
    id: "big-men",
    name: "Big Men Only",
    emoji: "🦍",
    description: "Centers and power forwards — the paint is packed tonight.",
  },
  {
    id: "guards-only",
    name: "Guards Only",
    emoji: "⚡",
    description: "Point guards and shooting guards — all handles, all shooting.",
  },
  {
    id: "wings",
    name: "Wings Only",
    emoji: "🦅",
    description: "Small forwards and shooting guards — the versatile two-way players.",
  },

  // Geographic / International
  {
    id: "international",
    name: "International Stars",
    emoji: "🌍",
    description: "The best from outside the USA — the game is global.",
  },

  // Style-based
  {
    id: "one-team",
    name: "One-Team Legends",
    emoji: "💯",
    description: "Loyalty. These players spent their career with one franchise.",
  },
  {
    id: "journeymen",
    name: "Journeymen",
    emoji: "🧳",
    description: "Four or more teams. They got around, but they got buckets.",
  },

  // Jersey number themes
  {
    id: "jersey-0",
    name: "Jersey #0",
    emoji: "0️⃣",
    description: "Players who wore #0 — making something from nothing.",
  },
  { id: "jersey-1", name: "Jersey #1", emoji: "1️⃣", description: "T-Mac, Penny, D-Rose — the #1s.", dailyOnly: true },
  { id: "jersey-3", name: "Jersey #3", emoji: "3️⃣", description: "Wade, AI, CP3 — the best to wear number 3." },
  {
    id: "jersey-5",
    name: "Jersey #5",
    emoji: "5️⃣",
    description: "Jason Kidd, De'Aaron Fox — the #5 club.",
    dailyOnly: true,
  },
  {
    id: "jersey-7",
    name: "Jersey #7",
    emoji: "7️⃣",
    description: "Carmelo's number — who else wore it best?",
    dailyOnly: true,
  },
  {
    id: "jersey-11",
    name: "Jersey #11",
    emoji: "🏀",
    description: "Isiah Thomas, Kyrie Irving — the #11 legends.",
    dailyOnly: true,
  },
  {
    id: "jersey-13",
    name: "Jersey #13",
    emoji: "🔢",
    description: "Wilt, Harden, Nash — lucky number 13.",
    dailyOnly: true,
  },
  {
    id: "jersey-21",
    name: "Jersey #21",
    emoji: "🏀",
    description: "Tim Duncan's number — the #21 greats.",
    dailyOnly: true,
  },
  {
    id: "jersey-23",
    name: "Jersey #23",
    emoji: "🐐",
    description: "The most iconic number in basketball. Who wore it best?",
  },
  { id: "jersey-24", name: "Jersey #24", emoji: "🎽", description: "Kobe's number — who else wore it best?" },
  {
    id: "jersey-33",
    name: "Jersey #33",
    emoji: "🏀",
    description: "Bird, Kareem, Pippen, Ewing — a legendary number.",
  },

  // Era / Decade pools
  {
    id: "pre-merger",
    name: "Pre-Merger Legends",
    emoji: "📺",
    description: "The pioneers — players from before the ABA-NBA merger.",
  },
  { id: "1960s-stars", name: "1960s Stars", emoji: "🏛️", description: "Russell, Wilt, Oscar — the originals." },
  { id: "1970s-stars", name: "1970s Stars", emoji: "🕺", description: "Kareem, Dr. J, the ABA merger era." },
  { id: "1980s-stars", name: "1980s Stars", emoji: "🎸", description: "Magic vs Bird. Showtime. The Celtics dynasty." },
  { id: "1990s-stars", name: "1990s Stars", emoji: "📼", description: "The golden era. Physical, dramatic, iconic." },
  { id: "2000s-stars", name: "2000s Stars", emoji: "💿", description: "The post-Jordan era — AI, Kobe, Duncan, Shaq." },
  { id: "2010s-stars", name: "2010s Stars", emoji: "📱", description: "The players who defined the social media era." },
  {
    id: "jordan-era",
    name: "Jordan Era",
    emoji: "🏆",
    description: "Late 80s to late 90s — the most iconic era in basketball.",
    dailyOnly: true,
  },
  {
    id: "spacing-era",
    name: "Spacing Era",
    emoji: "🎯",
    description: "The 3-point revolution — 2015 and beyond.",
    dailyOnly: true,
  },
  {
    id: "showtime-era",
    name: "Showtime Era",
    emoji: "✨",
    description: "Early-mid 80s — fast breaks, flash, entertainment.",
    dailyOnly: true,
  },
  {
    id: "physical-era",
    name: "Physical Era",
    emoji: "💪",
    description: "Early-mid 2000s — iso ball and bruising defense.",
    dailyOnly: true,
  },
  {
    id: "2020s-stars",
    name: "2020s Stars",
    emoji: "🔥",
    description: "Today's game. Jokic, Giannis, Wemby, and the next wave.",
  },
];

/**
 * New pools join the daily rotation the day after they ship (Eastern dates). The rotation shuffles
 * the whole list, so a pool added mid-day would change a daily draft people have already played;
 * give every new pool tomorrow's date here.
 */
const DAILY_FROM: Record<string, string> = Object.fromEntries(
  [
    ...["hawks", "nets", "hornets", "cavs", "nuggets", "pistons", "pacers", "clippers", "grizzlies"].map(
      (t) => `${t}-legends`,
    ),
    ...["wolves", "pelicans", "thunder", "magic", "blazers", "kings", "raptors", "jazz", "wizards"].map(
      (t) => `${t}-legends`,
    ),
    "celtics-vs-pistons",
    "knicks-vs-pacers",
    "lakers-vs-kings",
    "suns-vs-spurs",
    "warriors-vs-rockets",
    "heat-vs-celtics",
  ].map((id) => [id, "2026-12-03"]),
);

/**
 * Today's daily theme, keyed to the date in US Eastern time.
 * Rotates through non-decade, non-standard themes that have 10+ players.
 */
/** How many different players a pool has (a player listed for several seasons counts once). */

export function dailyTheme(now: Date = new Date()): { theme: DailyTheme; dateLabel: string; pool: Player[] } {
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const y = eastern.getFullYear();
  const m = eastern.getMonth();
  const d = eastern.getDate();
  const dateLabel = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  // All pools with 10+ players are eligible for the daily draft, from the day they join the rotation
  const viable = allPoolIds()
    .filter((id) => poolSize(id) >= 10 && (DAILY_FROM[id] ?? "") <= dateLabel)
    .map((id) => {
      const info = poolDisplayInfo(id);
      const theme = THEMES.find((t) => t.id === id);
      return { id, name: info.name, emoji: theme?.emoji ?? "🏀", description: info.description ?? "" };
    });

  const daysSinceEpoch = Math.floor(Date.UTC(y, m, d) / (24 * 60 * 60 * 1000));

  // Shuffle the pool list deterministically per cycle so themes are mixed.
  // Each full cycle gets a different shuffle so it doesn't repeat the same order.
  const cycleNum = Math.floor(daysSinceEpoch / viable.length);
  const shuffled = [...viable];
  let seed = cycleNum * 2654435761; // knuth multiplicative hash
  for (let i = shuffled.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) & 0x7fffffff; // LCG
    const j = seed % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const pick = shuffled[daysSinceEpoch % shuffled.length];

  // Build a DailyTheme-compatible object
  const theme: DailyTheme = THEMES.find((t) => t.id === pick.id) ?? {
    id: pick.id,
    name: pick.name,
    emoji: pick.emoji,
    description: pick.description,
  };

  let pool: Player[] | null = null;
  return {
    theme,
    dateLabel,
    // Read when first used: picking the theme needs no player data (pool sizes are in the index).
    get pool() {
      pool ??= getPoolEntries(theme.id).map(poolEntryToPlayer);
      return pool;
    },
  };
}
