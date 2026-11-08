import playersData from "@/data/players.json";
import { asInPool } from "./categories";
import type { Player } from "./types";

const PLAYERS = playersData as (Player & {
  rings?: number;
  country?: string;
  height?: number;
  draftYear?: number;
})[];

export interface DailyTheme {
  id: string;
  name: string;
  description: string;
  emoji: string;
  filter: (p: typeof PLAYERS[number]) => boolean;
  /** If true, this theme only appears in the daily rotation, not as a decade pool on the CPU page. */
  dailyOnly?: boolean;
}

/**
 * All available themed pools. Each must yield at least 10 players to form
 * a valid draft pool; themes that don't are skipped in the rotation.
 */
export const THEMES: DailyTheme[] = [
  // Team legends
  { id: "lakers-legends", name: "Lakers Legends", emoji: "💜", description: "Every player who wore the purple and gold.", filter: (p) => p.teams.includes("Lakers") },
  { id: "celtics-legends", name: "Celtics Legends", emoji: "☘️", description: "The banners hang heavy in Boston.", filter: (p) => p.teams.includes("Celtics") },
  { id: "bulls-legends", name: "Bulls Legends", emoji: "🐂", description: "From MJ to DRose — the best to wear the red.", filter: (p) => p.teams.includes("Bulls") },
  { id: "warriors-legends", name: "Warriors Legends", emoji: "🌉", description: "Dub Nation's finest, from Wilt to Steph.", filter: (p) => p.teams.includes("Warriors") },
  { id: "knicks-legends", name: "Knicks Legends", emoji: "🗽", description: "The best to play at MSG.", filter: (p) => p.teams.includes("Knicks") },
  { id: "heat-legends", name: "Heat Culture", emoji: "🔥", description: "The best of Heat culture.", filter: (p) => p.teams.includes("Heat") },
  { id: "sixers-legends", name: "Sixers Legends", emoji: "🔔", description: "Trust the process — and the legends who came before it.", filter: (p) => p.teams.includes("76ers") },
  { id: "rockets-legends", name: "Rockets Legends", emoji: "🚀", description: "Houston, we have legends.", filter: (p) => p.teams.includes("Rockets") },
  { id: "suns-legends", name: "Suns Legends", emoji: "☀️", description: "The Valley's finest — still chasing that ring.", filter: (p) => p.teams.includes("Suns") },
  { id: "mavs-legends", name: "Mavericks Legends", emoji: "🐴", description: "Dallas's best, from Dirk to Luka.", filter: (p) => p.teams.includes("Mavericks") },

  // Accolade-based
  { id: "no-rings", name: "No Rings Club", emoji: "💍", description: "All-time greats who never won it all. Can you build a team that would?", filter: (p) => p.rings === 0 },
  { id: "champions", name: "Champions Only", emoji: "🏆", description: "Every player here has a ring. Most have more than one.", filter: (p) => (p.rings ?? 0) >= 1 },
  { id: "dynasty", name: "Dynasty Members", emoji: "👑", description: "Three or more rings. The elite of the elite.", filter: (p) => (p.rings ?? 0) >= 3 },

  // Position-based
  { id: "big-men", name: "Big Men Only", emoji: "🦍", description: "Centers and power forwards — the paint is packed tonight.", filter: (p) => p.positions[0] === "C" || p.positions[0] === "PF" },
  { id: "guards-only", name: "Guards Only", emoji: "⚡", description: "Point guards and shooting guards — all handles, all shooting.", filter: (p) => p.positions[0] === "PG" || p.positions[0] === "SG" },
  { id: "wings", name: "Wings Only", emoji: "🦅", description: "Small forwards and shooting guards — the versatile two-way players.", filter: (p) => p.positions.includes("SF") },

  // Geographic / International
  { id: "international", name: "International Stars", emoji: "🌍", description: "The best from outside the USA — the game is global.", filter: (p) => (p.country ?? "USA") !== "USA" },

  // Style-based
  { id: "one-team", name: "One-Team Legends", emoji: "💯", description: "Loyalty. These players spent their career with one franchise.", filter: (p) => p.teams.length === 1 && p.rating >= 75 },
  { id: "journeymen", name: "The Journeymen", emoji: "🧳", description: "Four or more teams. They got around, but they got buckets.", filter: (p) => p.teams.length >= 4 },

  // Jersey number themes
  { id: "jersey-0-1", name: "Zero & One Club", emoji: "0️⃣", description: "Players who wore #0 or #1 — making something from nothing.", filter: (p) => p.number === 0 || p.number === 1 },
  { id: "jersey-23", name: "The #23s", emoji: "🐐", description: "The most iconic number in basketball. Who wore it best?", filter: (p) => p.number === 23 || p.teams.some(() => false) },
  { id: "jersey-3", name: "The #3s", emoji: "3️⃣", description: "Wade, AI, CP3 — the best to wear number 3.", filter: (p) => p.number === 3 },
  { id: "jersey-33", name: "The #33s", emoji: "🏀", description: "Bird, Kareem, Pippen, Ewing — a legendary number.", filter: (p) => p.number === 33 },

  // Era / Decade pools
  { id: "pre-merger", name: "Pre-Merger Legends", emoji: "📺", description: "The pioneers — players from before the ABA-NBA merger.", filter: (p) => {
    const eraStart = parseInt(p.era);
    return !isNaN(eraStart) && eraStart < 1976;
  }},
  { id: "1960s-stars", name: "1960s Stars", emoji: "🏛️", description: "Russell, Wilt, Oscar — the originals.", filter: (p) => p.era.includes("196") },
  { id: "1970s-stars", name: "1970s Stars", emoji: "🕺", description: "Kareem, Dr. J, the ABA merger era.", filter: (p) => p.era.includes("197") },
  { id: "1980s-stars", name: "1980s Stars", emoji: "🎸", description: "Magic vs Bird. Showtime. The Celtics dynasty.", filter: (p) => p.era.includes("198") },
  { id: "1990s-stars", name: "1990s Stars", emoji: "📼", description: "The golden era. Physical, dramatic, iconic.", filter: (p) => p.era.includes("199") },
  { id: "2000s-stars", name: "2000s Stars", emoji: "💿", description: "The post-Jordan era — AI, Kobe, Duncan, Shaq.", filter: (p) => p.era.includes("200") && !p.era.includes("2020") },
  { id: "2010s-stars", name: "2010s Stars", emoji: "📱", description: "The players who defined the social media era.", filter: (p) => p.era.includes("201") },
  { id: "2020s-stars", name: "2020s Stars", emoji: "🔥", description: "Today's game. Jokic, Giannis, Wemby, and the next wave.", filter: (p) => p.era.includes("202") },
];

/**
 * Today's daily theme, keyed to the date in US Eastern time.
 * Rotates through themes that have enough players for a draft (10+).
 */
export function dailyTheme(now: Date = new Date()): { theme: DailyTheme; dateLabel: string; pool: Player[] } {
  // Get Eastern date
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const y = eastern.getFullYear();
  const m = eastern.getMonth();
  const d = eastern.getDate();
  const dateLabel = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  // Filter to daily-eligible themes: exclude decade pools (always available on CPU page)
  // and themes that duplicate standard categories (international, champions).
  const DECADE_IDS = new Set(["1960s-stars", "1970s-stars", "1980s-stars", "1990s-stars", "2000s-stars", "2010s-stars", "2020s-stars", "pre-merger"]);
  const STANDARD_IDS = new Set(["international", "champions"]);
  const viable = THEMES.filter((t) =>
    !DECADE_IDS.has(t.id) && !STANDARD_IDS.has(t.id) && PLAYERS.filter(t.filter).length >= 10
  );

  // Rotate by day number (days since epoch, stable across time zones since we use Eastern date)
  const daysSinceEpoch = Math.floor(Date.UTC(y, m, d) / (24 * 60 * 60 * 1000));
  const theme = viable[daysSinceEpoch % viable.length];

  // Apply per-pool jersey and rating overrides for this theme
  const pool = PLAYERS.filter(theme.filter).map((p) => asInPool(p as Player, theme.id));

  return { theme, dateLabel, pool };
}

export function dailyThemeSeed(dateLabel: string): string {
  return `courtside-daily-${dateLabel}`;
}
