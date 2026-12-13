import type { JerseyLook } from "./jerseyColors";
import type { JerseyDetail } from "./jerseyDesigns";

/**
 * Every locker team's jersey comes in three colorways: the one it has always worn (free with the jersey) and two
 * more, bought once each (src/domain/progression/lockerSlots). Each extra colorway is the team's real look in that
 * color, with the team's own signature detail recoloured to suit it, so the white jerseys show a sheen best.
 *
 * A colorway's id is its color ("white", "black"); it never changes, since purchases name it.
 */
export interface Colorway {
  /** Stable id, the color in lower case with dashes ("jersey-blue"). */
  id: string;
  /** Shown in the locker: "White", "Black". */
  name: string;
  /** What changes from the team's usual jersey (colors, and the detail when it has to follow them). */
  look: Partial<JerseyLook>;
}

/** The usual jersey's name for each team, as a colorway: what it is called beside the two extra ones. */
export const USUAL_COLORWAY: Record<string, string> = {
  Hawks: "Red",
  Celtics: "Green",
  Nets: "Black",
  Hornets: "Teal",
  Bulls: "Red",
  Cavaliers: "Wine",
  Mavericks: "Blue",
  Nuggets: "Navy",
  Pistons: "Blue",
  Warriors: "Royal",
  Rockets: "Red",
  Pacers: "Navy",
  Clippers: "Red",
  Lakers: "Gold",
  Grizzlies: "Blue",
  Heat: "Black",
  Bucks: "Green",
  Timberwolves: "Navy",
  Pelicans: "Navy",
  Knicks: "Blue",
  Thunder: "Blue",
  Magic: "Black",
  "76ers": "Blue",
  Suns: "Purple",
  "Trail Blazers": "Black",
  Kings: "Purple",
  Spurs: "Black",
  Raptors: "Purple",
  Jazz: "Mountain",
  Wizards: "Navy",
  SuperSonics: "Green",
  Bullets: "Red",
  Royals: "Blue",
  Braves: "Navy",
  Oaks: "Green",
  Pipers: "Blue",
  Stars: "Blue",
  Colonels: "Blue",
  "Goon Squad": "Charcoal",
  Monstars: "Black",
};

const W = "#FFFFFF";
const K = "#0A0A0A";
const way = (name: string, look: Partial<JerseyLook>): Colorway => ({
  id: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  look,
});
const detail = (d: JerseyDetail) => d;

/** The two extra colorways of every locker team (the usual one is USUAL_COLORWAY). */
export const TEAM_COLORWAYS: Record<string, [Colorway, Colorway]> = {
  Hawks: [
    way("White", {
      body: W,
      trim: "#E03A3E",
      inner: K,
      number: "#E03A3E",
      detail: detail({ kind: "sidePanels", color: "#E03A3E" }),
    }),
    way("Black", {
      body: "#1A1A1A",
      trim: "#E03A3E",
      inner: "#C1D32F",
      number: W,
      detail: detail({ kind: "sidePanels", color: "#E03A3E" }),
    }),
  ],
  Celtics: [
    way("White", { body: W, trim: "#007A33", inner: "#BA9653", number: "#007A33" }),
    way("Black", { body: "#1A1A1A", trim: "#007A33", inner: "#BA9653", number: W }),
  ],
  Nets: [
    way("White", {
      body: W,
      trim: "#1A1A1A",
      inner: "#8A8D8F",
      number: "#1A1A1A",
      detail: detail({ kind: "split", color: "#D9D9D9" }),
      numberOutline: W,
    }),
    way("Jersey Blue", {
      body: "#002A60",
      trim: W,
      inner: "#CD1041",
      number: W,
      detail: detail({ kind: "split", color: "#CD1041" }),
      numberOutline: "#002A60",
    }),
  ],
  Hornets: [
    way("White", {
      body: W,
      trim: "#00788C",
      inner: "#1D1160",
      number: "#00788C",
      detail: detail({ kind: "pinstripes", color: "#9ED6DE" }),
      numberOutline: W,
    }),
    way("Purple", {
      body: "#1D1160",
      trim: "#00788C",
      inner: W,
      number: W,
      detail: detail({ kind: "pinstripes", color: "#00788C" }),
      numberOutline: "#1D1160",
    }),
  ],
  Bulls: [
    way("White", { body: W, trim: "#CE1141", inner: K, number: "#CE1141" }),
    way("Black", { body: "#1A1A1A", trim: "#CE1141", inner: W, number: W }),
  ],
  Cavaliers: [
    way("White", {
      body: W,
      trim: "#860038",
      inner: "#FDBB30",
      number: "#860038",
      detail: detail({ kind: "shoulders", color: "#860038" }),
    }),
    way("Gold", {
      body: "#FDBB30",
      trim: "#860038",
      inner: "#041E42",
      number: "#860038",
      detail: detail({ kind: "shoulders", color: "#860038" }),
    }),
  ],
  Mavericks: [
    way("White", {
      body: W,
      trim: "#00538C",
      inner: "#002B5E",
      number: "#00538C",
      detail: detail({ kind: "sidePanels", color: "#00538C" }),
    }),
    way("Navy", {
      body: "#002B5E",
      trim: "#B8C4CA",
      inner: "#00538C",
      number: W,
      detail: detail({ kind: "sidePanels", color: "#00538C" }),
    }),
  ],
  Nuggets: [
    way("White", { body: W, trim: "#0E2240", inner: "#FEC524", number: "#0E2240" }),
    way("Gold", { body: "#FEC524", trim: "#0E2240", inner: "#8B2131", number: "#0E2240" }),
  ],
  Pistons: [
    way("White", {
      body: W,
      trim: "#1D42BA",
      inner: "#C8102E",
      number: "#1D42BA",
      detail: detail({ kind: "chestV", color: "#C8102E" }),
    }),
    way("Red", {
      body: "#C8102E",
      trim: "#1D42BA",
      inner: W,
      number: W,
      detail: detail({ kind: "chestV", color: "#1D42BA" }),
    }),
  ],
  Warriors: [
    way("White", {
      body: W,
      trim: "#1D428A",
      inner: "#FFC72C",
      number: "#1D428A",
      detail: detail({ kind: "shoulders", color: "#FFC72C" }),
    }),
    way("Gold", {
      body: "#FFC72C",
      trim: "#1D428A",
      inner: W,
      number: "#1D428A",
      detail: detail({ kind: "shoulders", color: "#1D428A" }),
    }),
  ],
  Rockets: [
    way("White", {
      body: W,
      trim: "#CE1141",
      inner: K,
      number: "#CE1141",
      detail: detail({ kind: "pinstripes", color: "#C4CED4" }),
      numberOutline: W,
    }),
    way("Black", {
      body: "#1A1A1A",
      trim: "#CE1141",
      inner: "#C4CED4",
      number: W,
      detail: detail({ kind: "pinstripes", color: "#CE1141" }),
      numberOutline: "#1A1A1A",
    }),
  ],
  Pacers: [
    way("White", {
      body: W,
      trim: "#002D62",
      inner: "#FDBB30",
      number: "#002D62",
      detail: detail({ kind: "pinstripes", color: "#FDBB30" }),
      numberOutline: W,
    }),
    way("Gold", {
      body: "#FDBB30",
      trim: "#002D62",
      inner: W,
      number: "#002D62",
      detail: detail({ kind: "pinstripes", color: "#002D62" }),
      numberOutline: "#FDBB30",
    }),
  ],
  Clippers: [
    way("White", {
      body: W,
      trim: "#C8102E",
      inner: "#1D428A",
      number: "#C8102E",
      detail: detail({ kind: "sidePanels", color: "#1D428A" }),
    }),
    way("Navy", {
      body: "#1D428A",
      trim: "#C8102E",
      inner: W,
      number: W,
      detail: detail({ kind: "sidePanels", color: "#C8102E" }),
    }),
  ],
  // Gold is the Lakers' home jersey; purple is the road one, white the alternate.
  Lakers: [
    way("Purple", { body: "#552583", trim: "#FDB927", inner: W, number: "#FDB927" }),
    way("White", { body: W, trim: "#552583", inner: "#FDB927", number: "#552583" }),
  ],
  Grizzlies: [
    way("White", {
      body: W,
      trim: "#12173F",
      inner: "#5D76A9",
      number: "#12173F",
      detail: detail({ kind: "shoulders", color: "#5D76A9" }),
    }),
    way("Navy", {
      body: "#12173F",
      trim: "#5D76A9",
      inner: "#F5B112",
      number: W,
      detail: detail({ kind: "shoulders", color: "#5D76A9" }),
    }),
  ],
  Heat: [
    way("White", {
      body: W,
      trim: "#98002E",
      inner: K,
      number: "#98002E",
      detail: detail({ kind: "sidePanels", color: "#98002E", line: K }),
    }),
    way("Red", {
      body: "#98002E",
      trim: W,
      inner: K,
      number: W,
      detail: detail({ kind: "sidePanels", color: K, line: W }),
    }),
  ],
  Bucks: [
    way("Cream", {
      body: "#EEE1C6",
      trim: "#00471B",
      inner: "#0077C0",
      number: "#00471B",
      detail: detail({ kind: "sidePanels", color: "#00471B" }),
    }),
    way("Black", {
      body: "#1A1A1A",
      trim: "#EEE1C6",
      inner: "#00471B",
      number: "#EEE1C6",
      detail: detail({ kind: "sidePanels", color: "#00471B" }),
    }),
  ],
  Timberwolves: [
    way("White", {
      body: W,
      trim: "#0C2340",
      inner: "#78BE20",
      number: "#0C2340",
      detail: detail({ kind: "fade", from: W, to: "#DCEFD0", hem: { kind: "trees", color: "#236192" } }),
      numberOutline: W,
    }),
    way("Green", {
      body: "#2E6B3A",
      trim: W,
      inner: "#0C2340",
      number: W,
      detail: detail({ kind: "fade", from: "#2E6B3A", to: "#0C2340", hem: { kind: "trees", color: "#0B2A1A" } }),
      numberOutline: "#2E6B3A",
    }),
  ],
  Pelicans: [
    way("White", {
      body: W,
      trim: "#0C2340",
      inner: "#B4975A",
      number: "#0C2340",
      detail: detail({ kind: "sideStripes", outer: "#C8102E", inner: "#B4975A" }),
    }),
    way("Red", {
      body: "#C8102E",
      trim: "#B4975A",
      inner: "#0C2340",
      number: W,
      detail: detail({ kind: "sideStripes", outer: "#0C2340", inner: "#B4975A" }),
    }),
  ],
  Knicks: [
    way("White", {
      body: W,
      trim: "#006BB6",
      inner: "#F58426",
      number: "#006BB6",
      detail: detail({ kind: "sideStripes", outer: "#F58426", inner: "#F58426" }),
    }),
    way("Black", {
      body: "#1A1A1A",
      trim: "#F58426",
      inner: "#006BB6",
      number: W,
      detail: detail({ kind: "sideStripes", outer: "#006BB6", inner: "#F58426" }),
    }),
  ],
  Thunder: [
    way("White", {
      body: W,
      trim: "#007AC1",
      inner: "#EF3B24",
      number: "#007AC1",
      detail: detail({ kind: "lightning", color: "#EF3B24" }),
    }),
    way("Navy", {
      body: "#002D62",
      trim: "#EF3B24",
      inner: "#FDBB30",
      number: W,
      detail: detail({ kind: "lightning", color: "#EF3B24" }),
    }),
  ],
  Magic: [
    way("White", {
      body: W,
      trim: "#0077C0",
      inner: K,
      number: "#0077C0",
      detail: detail({ kind: "pinstripes", color: K }),
      numberOutline: W,
    }),
    way("Blue", {
      body: "#0077C0",
      trim: W,
      inner: K,
      number: W,
      detail: detail({ kind: "pinstripes", color: K }),
      numberOutline: "#0077C0",
    }),
  ],
  "76ers": [
    way("White", {
      body: W,
      trim: "#006BB6",
      inner: "#ED174C",
      number: "#006BB6",
      detail: detail({ kind: "starBand", band: "#006BB6", stars: W }),
    }),
    way("Red", {
      body: "#ED174C",
      trim: "#006BB6",
      inner: W,
      number: W,
      detail: detail({ kind: "starBand", band: "#006BB6", stars: W }),
    }),
  ],
  Suns: [
    way("White", {
      body: W,
      trim: "#1D1160",
      inner: "#E56020",
      number: "#1D1160",
      detail: detail({ kind: "sideStripes", outer: "#E56020", inner: "#F9AD1B" }),
    }),
    way("Orange", {
      body: "#E56020",
      trim: "#1D1160",
      inner: "#F9AD1B",
      number: W,
      detail: detail({ kind: "sideStripes", outer: "#1D1160", inner: "#F9AD1B" }),
    }),
  ],
  "Trail Blazers": [
    way("White", {
      body: W,
      trim: K,
      inner: "#E03A3E",
      number: K,
      detail: detail({ kind: "shoulderSash", wide: "#E03A3E", thin: K }),
      numberOutline: W,
    }),
    way("Red", {
      body: "#E03A3E",
      trim: W,
      inner: K,
      number: W,
      detail: detail({ kind: "shoulderSash", wide: K, thin: W }),
      numberOutline: "#E03A3E",
    }),
  ],
  Kings: [
    way("White", {
      body: W,
      trim: "#5A2D81",
      inner: "#A2AAAD",
      number: "#5A2D81",
      detail: detail({ kind: "sidePanels", color: "#5A2D81" }),
    }),
    way("Black", {
      body: "#1A1A1A",
      trim: "#5A2D81",
      inner: "#A2AAAD",
      number: W,
      detail: detail({ kind: "sidePanels", color: "#5A2D81" }),
    }),
  ],
  Spurs: [
    way("White", { body: W, trim: K, inner: "#C4CED4", number: K }),
    way("Silver", { body: "#C4CED4", trim: K, inner: W, number: K }),
  ],
  Raptors: [
    way("White", {
      body: W,
      trim: "#6B3FA0",
      inner: "#CE1141",
      number: "#6B3FA0",
      detail: detail({ kind: "sidePanels", color: "#CE1141", jagged: true }),
    }),
    way("Red", {
      body: "#CE1141",
      trim: K,
      inner: "#B4975A",
      number: W,
      detail: detail({ kind: "sidePanels", color: K, jagged: true }),
    }),
  ],
  Jazz: [
    way("White", {
      body: W,
      trim: "#4D2A82",
      inner: "#00A9B7",
      number: "#4D2A82",
      detail: detail({ kind: "fade", from: W, to: "#DCD3F0", hem: { kind: "peaks", color: "#4D2A82" } }),
      numberOutline: W,
    }),
    way("Purple", {
      body: "#4D2A82",
      trim: "#00A9B7",
      inner: "#C77E3A",
      number: W,
      detail: detail({ kind: "fade", from: "#4D2A82", to: "#2A1650", hem: { kind: "peaks", color: "#00A9B7" } }),
      numberOutline: "#2A1650",
    }),
  ],
  Wizards: [
    way("White", {
      body: W,
      trim: "#002B5C",
      inner: "#E31837",
      number: "#002B5C",
      detail: detail({ kind: "starBand", band: "#002B5C", stars: W }),
    }),
    way("Red", {
      body: "#E31837",
      trim: "#002B5C",
      inner: W,
      number: W,
      detail: detail({ kind: "starBand", band: "#002B5C", stars: W }),
    }),
  ],
  SuperSonics: [
    way("White", {
      body: W,
      trim: "#006B3C",
      inner: "#FFC200",
      number: "#006B3C",
      detail: detail({ kind: "shoulders", color: "#006B3C" }),
    }),
    way("Gold", {
      body: "#FFC200",
      trim: "#006B3C",
      inner: W,
      number: "#006B3C",
      detail: detail({ kind: "shoulders", color: "#006B3C" }),
    }),
  ],
  Bullets: [
    way("White", {
      body: W,
      trim: "#CE1141",
      inner: "#002B5C",
      number: "#CE1141",
      detail: detail({ kind: "rainbowBand", colors: ["#CE1141", "#002B5C", "#CE1141"] }),
    }),
    way("Blue", {
      body: "#002B5C",
      trim: "#CE1141",
      inner: W,
      number: W,
      detail: detail({ kind: "rainbowBand", colors: [W, "#CE1141", W] }),
    }),
  ],
  Royals: [
    way("White", { body: W, trim: "#003DA5", inner: "#C8102E", number: "#003DA5" }),
    way("Red", { body: "#C8102E", trim: W, inner: "#003DA5", number: W }),
  ],
  Braves: [
    way("White", {
      body: W,
      trim: "#002B5C",
      inner: "#F58426",
      number: "#002B5C",
      detail: detail({ kind: "sideStripes", outer: "#F58426", inner: "#002B5C" }),
    }),
    way("Orange", {
      body: "#F58426",
      trim: "#002B5C",
      inner: W,
      number: "#002B5C",
      detail: detail({ kind: "sideStripes", outer: "#002B5C", inner: W }),
    }),
  ],
  Oaks: [
    way("White", {
      body: W,
      trim: "#007A33",
      inner: "#FFC72C",
      number: "#007A33",
      detail: detail({ kind: "pinstripes", color: "#FFC72C" }),
      numberOutline: W,
    }),
    way("Gold", {
      body: "#FFC72C",
      trim: "#007A33",
      inner: W,
      number: "#007A33",
      detail: detail({ kind: "pinstripes", color: "#007A33" }),
      numberOutline: "#FFC72C",
    }),
  ],
  Pipers: [
    way("White", {
      body: W,
      trim: "#1D4F91",
      inner: "#F58426",
      number: "#1D4F91",
      detail: detail({ kind: "sidePanels", color: "#F58426" }),
    }),
    way("Orange", {
      body: "#F58426",
      trim: "#1D4F91",
      inner: W,
      number: "#1D4F91",
      detail: detail({ kind: "sidePanels", color: "#1D4F91" }),
    }),
  ],
  Stars: [
    way("White", {
      body: W,
      trim: "#0033A0",
      inner: "#C8102E",
      number: "#0033A0",
      detail: detail({ kind: "chestV", color: "#C8102E" }),
    }),
    way("Red", {
      body: "#C8102E",
      trim: W,
      inner: "#0033A0",
      number: W,
      detail: detail({ kind: "chestV", color: "#0033A0" }),
    }),
  ],
  Colonels: [
    way("White", {
      body: W,
      trim: "#0046AD",
      inner: "#C8102E",
      number: "#0046AD",
      detail: detail({ kind: "sideStripes", outer: "#C8102E", inner: "#0046AD" }),
    }),
    // Their first look (1967-70): chartreuse and white.
    way("Chartreuse", {
      body: "#9BC53D",
      trim: W,
      inner: "#0046AD",
      number: W,
      detail: detail({ kind: "sideStripes", outer: W, inner: "#0046AD" }),
    }),
  ],
  "Goon Squad": [
    way("White", {
      body: W,
      trim: "#2B2B2B",
      inner: "#B8F135",
      number: "#2B2B2B",
      detail: detail({ kind: "lightning", color: "#B8F135" }),
    }),
    way("Neon", {
      body: "#B8F135",
      trim: "#2B2B2B",
      inner: W,
      number: "#2B2B2B",
      detail: detail({ kind: "lightning", color: "#2B2B2B" }),
    }),
  ],
  Monstars: [
    way("White", {
      body: W,
      trim: "#8E44AD",
      inner: "#1C1C1C",
      number: "#8E44AD",
      detail: detail({ kind: "fade", from: W, to: "#E6D3EF", hem: { kind: "peaks", color: "#8E44AD" } }),
      numberOutline: W,
    }),
    way("Purple", {
      body: "#8E44AD",
      trim: "#1C1C1C",
      inner: W,
      number: W,
      detail: detail({ kind: "fade", from: "#8E44AD", to: "#4B1F6B", hem: { kind: "peaks", color: "#1C1C1C" } }),
      numberOutline: "#4B1F6B",
    }),
  ],
};

/**
 * The usual jerseys of the ten locker teams outside the thirty franchises, with a signature detail each like the
 * franchises' (JERSEY_DESIGNS in src/domain/players/jerseyColors.ts).
 */
export const OTHER_TEAM_JERSEYS: Record<string, JerseyLook & { detail: JerseyDetail }> = {
  SuperSonics: {
    body: "#006B3C",
    trim: "#FFC200",
    inner: W,
    number: "#FFC200",
    detail: { kind: "shoulders", color: "#FFC200" },
  },
  // The '70s Bullets: red, with a band of white, blue and white across the chest.
  Bullets: {
    body: "#CE1141",
    trim: W,
    inner: "#002B5C",
    number: W,
    detail: { kind: "rainbowBand", colors: [W, "#002B5C", W] },
  },
  Royals: { body: "#003DA5", trim: W, inner: "#C8102E", number: W, detail: { kind: "plain" } },
  Braves: {
    body: "#002B5C",
    trim: "#F58426",
    inner: W,
    number: W,
    detail: { kind: "sideStripes", outer: "#F58426", inner: W },
  },
  Oaks: {
    body: "#007A33",
    trim: "#FFC72C",
    inner: W,
    number: "#FFC72C",
    detail: { kind: "pinstripes", color: "#FFC72C" },
    numberOutline: "#007A33",
  },
  // The Pipers' first colors (1967-70), blue and orange.
  Pipers: { body: "#1D4F91", trim: "#F58426", inner: W, number: W, detail: { kind: "sidePanels", color: "#F58426" } },
  Stars: { body: "#0033A0", trim: W, inner: "#C8102E", number: W, detail: { kind: "chestV", color: "#C8102E" } },
  // The Colonels from 1970: blue, red and white.
  Colonels: {
    body: "#0046AD",
    trim: W,
    inner: "#C8102E",
    number: W,
    detail: { kind: "sideStripes", outer: "#C8102E", inner: W },
  },
  "Goon Squad": {
    body: "#2B2B2B",
    trim: "#B8F135",
    inner: W,
    number: "#B8F135",
    detail: { kind: "lightning", color: "#B8F135" },
  },
  Monstars: {
    body: "#1C1C1C",
    trim: "#8E44AD",
    inner: W,
    number: W,
    detail: { kind: "fade", from: "#1C1C1C", to: "#4B1F6B", hem: { kind: "peaks", color: "#8E44AD" } },
    numberOutline: "#1C1C1C",
  },
};
