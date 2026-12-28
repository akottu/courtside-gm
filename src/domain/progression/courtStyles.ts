import { COSMETIC_TEAMS } from "./franchises";
import { mix, PREMIUM_NAMES, SOLID_NAMES } from "./nameColors";
import { kitKey, KITS } from "./practiceKits";
import type { Tier } from "./cosmeticTiers";

/**
 * Courts: the floor behind a GM's roster in games and on their profile. Every court has five tiers, each a whole
 * different floor (none of them moves):
 *
 * - A team's: I Home (its current floor), II Alternate (an older era or a throwback), III Blacktop (a park court in
 *   its colors, named for a part of its city), IV Cup (its painted NBA Cup floor), V City (its City Edition look on a
 *   dark floor). Its arena floors (not the park) carry its honors.
 * - A solid's and a Premium court's: the same five in its color or its gradient.
 * - The practice kits': one plain maple gym each, free, no tiers.
 *
 * The marks follow a real court: the lane edged once, in its own color only where the real floor has one; the
 * free-throw circle solid outside the lane and dashed inside it; the restricted arc; the hash marks. Where a line or
 * the rim wouldn't show on what's under it, it turns white or black (components/ui/CourtArt).
 *
 * Bought items are "court:<id>" and "court:<id>@<tier>" in profiles.purchased_cosmetics; ids are the name colors'
 * (a solid's "HOTRED", a team's "BOS", a Premium court's lowercased "inferno") and the kits' "kit-fog".
 */

/** The wood (or not) under the lines. */
export type CourtFloor =
  | "maple"
  | "blonde"
  | "parquet"
  | "herringbone"
  | "greyHerringbone"
  | "crossGrain"
  | "honeycomb"
  | "ebony"
  | "asphalt"
  | "painted";

export interface CourtLook {
  /** What this tier is, in a few words ("Home", "Shaq & Kobe era"). */
  name: string;
  floor: CourtFloor;
  /** A painted floor's color (floor "painted"), or a stain over the wood. */
  floorColor?: string;
  /** The lane: a color or a CSS background. */
  key: string;
  /** The lane's edge, where the real floor has one in its own color. */
  keyEdge?: string;
  /** Court lines. */
  lines: string;
  /** The three-point line, if it isn't the line color. */
  three?: string;
  /** Paint filling the area inside the three-point line, round the lane (a color or CSS background). */
  arc?: string;
  /** A strip the lane's width from the lane to half court (the 2023 Cup "runway"). */
  runway?: string;
  /** The center circle's fill, and its inner ring. */
  center: string;
  centerRing?: string;
  /** The band round the floor: its color, what's written on it and in what. `stripes` run along its inner edge;
   *  `texture` is drawn over the color (sand, brick, a park's green). */
  apron: { color: string; text: string; ink: string; stripes?: readonly string[]; texture?: string };
  /** A team's honors, on its arena floors: championships (trophies) then NBA Cups (stars) then Finals lost
   *  (banners), bottom left; retired numbers (mini jerseys), bottom right. */
  honors?: CourtHonors;
  /** An outdoor park court: a chain-link fence round it unless `fence` is false. */
  outdoor?: boolean;
  fence?: boolean;
}

/** A team's honors, through the 2026 NBA Cup. */
export interface CourtHonors {
  /** Championships. */
  titles: number;
  /** NBA Cup wins. */
  cups: number;
  /** Finals lost (Finals appearances less the titles): conference titles without the ring. */
  finalsLost: number;
  /** Numbers retired for the team's own people (not Bill Russell's league-wide 6). */
  retired: number;
}

const W = "#FFFFFF";
const K = "#0A0A0A";
const SAND =
  "radial-gradient(rgba(120,90,40,.35) .8px,transparent 1.2px) 0 0/5px 5px,radial-gradient(rgba(255,255,255,.35) .6px,transparent 1px) 2px 3px/7px 7px";
const SAND_LIGHT = "radial-gradient(rgba(255,255,255,.35) .7px,transparent 1.1px) 0 0/6px 6px";
const LIMESTONE =
  "linear-gradient(0deg,rgba(60,45,20,.14) 1px,transparent 1px) 0 0/100% 8px,linear-gradient(90deg,rgba(60,45,20,.10) 1px,transparent 1px) 0 0/18px 100%";
const BRICK =
  "linear-gradient(0deg,rgba(225,210,190,.45) 1px,transparent 1px) 0 0/100% 6px,linear-gradient(90deg,rgba(225,210,190,.45) 1px,transparent 1px) 0 0/12px 100%";

type Ladder = [CourtLook, CourtLook, CourtLook, CourtLook, CourtLook];

/** A team's Home, Alternate, Cup and City floors; its Blacktop and honors are added from TEAM_EXTRAS. */
const ladder = (home: CourtLook, alt: CourtLook, cup: CourtLook, city: CourtLook): Ladder => [
  home,
  alt,
  home,
  cup,
  city,
];

type Spec = {
  n: string;
  f?: CourtFloor;
  fc?: string;
  k: string;
  e?: string;
  l?: string;
  three?: string;
  arc?: string;
  run?: string;
  c: string;
  r?: string;
  b: string;
  t: string;
  i: string;
  s?: readonly string[];
};
const C = (x: Spec): CourtLook => ({
  name: x.n,
  floor: x.f ?? "maple",
  ...(x.fc ? { floorColor: x.fc } : {}),
  key: x.k,
  ...(x.e ? { keyEdge: x.e } : {}),
  lines: x.l ?? W,
  ...(x.three ? { three: x.three } : {}),
  ...(x.arc ? { arc: x.arc } : {}),
  ...(x.run ? { runway: x.run } : {}),
  center: x.c,
  ...(x.r ? { centerRing: x.r } : {}),
  apron: { color: x.b, text: x.t, ink: x.i, ...(x.s ? { stripes: x.s } : {}) },
});
const DARK = "rgba(60,30,10,.35)";
/** Light maple, for a light-stained area inside the arc on a darker floor. */
const MAPLE_CSS = "linear-gradient(rgba(230,190,130,.55),rgba(230,190,130,.55))";

// Lakers: purple and gold.
const LAL_P = "#552583";
const LAL_G = "#FDB927";
// Heat.
const MIA_R = "#98002E";
const MIA_Y = "#F9A01B";
const MIA_O = "#F26522";
// Spurs.
const SAS_S = "#C4CED4";
const FIESTA = ["#00A9B5", "#E0218A", "#F7941D"] as const;
// Nets.
const BKN_G = "#8C8C8C";
// Grizzlies.
const MEM_N = "#12173F";
const MEM_B = "#7D9BC1";
const MEM_Y = "#FDBB30";
// Hornets.
const CHA_T = "#00788C";
const CHA_P = "#1D1160";
const CHA_M = "#8FD3BE";
// Celtics.
const BOS_G = "#007A33";
const BOS_T = "#C9B07A";
// Warriors.
const GSW_B = "#1D428A";
const GSW_Y = "#FFC72C";

/** Each team's floors. Where the real floors are documented they follow them; the rest are in the team's colors. */
const TEAM_LADDERS: Record<string, Ladder> = {
  LAL: ladder(
    // A light floor, the key purple with a gold edge, a purple three-point line, gold round the court.
    {
      name: "Home",
      floor: "maple",
      key: LAL_P,
      keyEdge: LAL_G,
      lines: W,
      three: LAL_P,
      center: LAL_G,
      centerRing: LAL_P,
      apron: { color: LAL_G, text: "LAKERS", ink: LAL_P },
    },
    // The Shaq & Kobe years: a darker gold key, purple round the court.
    {
      name: "Shaq & Kobe era",
      floor: "maple",
      key: "#E8A317",
      lines: W,
      center: LAL_P,
      centerRing: "#E8A317",
      apron: { color: LAL_P, text: "LOS ANGELES", ink: "#E8A317" },
    },
    // 2025 Cup: gold painted floor, purple apron.
    {
      name: "Cup",
      floor: "painted",
      floorColor: LAL_G,
      key: "#E9A51C",
      lines: LAL_P,
      center: LAL_P,
      centerRing: LAL_G,
      apron: { color: LAL_P, text: "LOS ANGELES", ink: LAL_G },
    },
    // City Edition 2024: black fading to purple, gold.
    {
      name: "City · Lake Show",
      floor: "ebony",
      key: `linear-gradient(180deg,${K},${LAL_P})`,
      keyEdge: LAL_G,
      lines: LAL_G,
      center: LAL_P,
      centerRing: LAL_G,
      apron: { color: K, text: "LAKE SHOW", ink: LAL_G },
    },
  ),
  MIA: ladder(
    // A light floor, the key yellow fading to orange with a red edge, the flaming ball at center.
    {
      name: "Home",
      floor: "maple",
      key: `linear-gradient(180deg,${MIA_O},${MIA_Y})`,
      keyEdge: MIA_R,
      lines: W,
      center: MIA_R,
      centerRing: MIA_Y,
      apron: { color: K, text: "MIAMI HEAT", ink: "#E0123C" },
    },
    // 1999–2004: the all-black key.
    {
      name: "Black paint (1999–2004)",
      floor: "maple",
      key: K,
      keyEdge: MIA_R,
      lines: W,
      center: K,
      centerRing: MIA_R,
      apron: { color: MIA_R, text: "MIAMI", ink: W },
    },
    // 2024 Cup: yellow floor, red apron, black wordmark.
    {
      name: "Cup",
      floor: "painted",
      floorColor: MIA_Y,
      key: MIA_O,
      lines: K,
      center: MIA_R,
      centerRing: MIA_Y,
      apron: { color: MIA_R, text: "HEAT", ink: K },
    },
    // Vice Nights: pink and blue bands round the floor.
    {
      name: "City · Vice",
      floor: "ebony",
      key: "#41B6E6",
      lines: "#F9A1BC",
      center: K,
      centerRing: "#F9A1BC",
      apron: { color: K, text: "VICE", ink: "#F9A1BC", stripes: ["#F9A1BC", "#41B6E6"] },
    },
  ),
  SAS: ladder(
    // Silver and black: a black key, silver round the court.
    {
      name: "Home",
      floor: "maple",
      key: K,
      lines: W,
      center: K,
      centerRing: SAS_S,
      apron: { color: K, text: "SAN ANTONIO", ink: SAS_S },
    },
    // The ABA classic (2026–27): natural wood, red lanes, a blue apron, SAN ANTONIO TEXAS round a red Texas.
    {
      name: "ABA classic",
      floor: "maple",
      key: "#C8102E",
      lines: W,
      center: W,
      centerRing: "#C8102E",
      apron: { color: "#1D428A", text: "SPURS", ink: W },
    },
    // 2024 Cup: dark grey floor, lighter grey apron.
    {
      name: "Cup",
      floor: "painted",
      floorColor: "#4A4E52",
      key: K,
      lines: W,
      center: K,
      centerRing: SAS_S,
      apron: { color: "#8A9096", text: "SAN ANTONIO", ink: K },
    },
    // Fiesta: teal, pink and orange on black.
    {
      name: "City · Fiesta",
      floor: "ebony",
      key: `linear-gradient(90deg,${FIESTA[0]} 0 33.3%,${FIESTA[1]} 33.3% 66.6%,${FIESTA[2]} 66.6%)`,
      lines: W,
      center: K,
      centerRing: FIESTA[0],
      apron: { color: K, text: "SAN ANTONIO", ink: W, stripes: FIESTA },
    },
  ),
  BKN: ladder(
    // The grey herringbone: a darker grey key, black lines, black round the court.
    {
      name: "Home",
      floor: "greyHerringbone",
      key: "#5E5E5E",
      lines: K,
      center: K,
      centerRing: W,
      apron: { color: K, text: "BROOKLYN NETS", ink: W },
    },
    // 2012–2019: dark herringbone wood, the key black into a black frame, white lines.
    {
      name: "Black & white (2012–19)",
      floor: "herringbone",
      key: K,
      lines: W,
      center: W,
      centerRing: K,
      apron: { color: K, text: "BROOKLYN", ink: W },
    },
    // 2026 Cup: light grey floor, charcoal apron with a black chevron strip.
    {
      name: "Cup",
      floor: "painted",
      floorColor: "#B9B9B9",
      key: BKN_G,
      lines: K,
      center: K,
      centerRing: W,
      apron: { color: "#3A3A3A", text: "BROOKLYN NETS", ink: W, stripes: [K] },
    },
    // Biggie: Coogi colors round a black floor.
    {
      name: "City · Biggie",
      floor: "ebony",
      key: "#3A3A3A",
      lines: W,
      center: K,
      centerRing: "#E4B429",
      apron: { color: K, text: "BED-STUY", ink: W, stripes: ["#E4B429", "#D2453C", "#2E8FC6", "#3DA35D"] },
    },
  ),
  MEM: ladder(
    // Boards across the floor; navy key with a gold edge, Beale Street blue lines, navy round the court.
    {
      name: "Home",
      floor: "crossGrain",
      key: MEM_N,
      keyEdge: MEM_Y,
      lines: MEM_B,
      center: MEM_N,
      centerRing: MEM_B,
      apron: { color: MEM_N, text: "MEMPHIS", ink: MEM_B },
    },
    // Vancouver (1995–2001): turquoise, red, bronze and black. (The Vancouver retro team is retired.)
    {
      name: "Vancouver throwback",
      floor: "maple",
      key: "#00A5A0",
      keyEdge: "#E43C40",
      lines: W,
      center: K,
      centerRing: "#BC7844",
      apron: { color: K, text: "VANCOUVER", ink: "#BC7844" },
    },
    // 2026 Cup: grey floor, navy apron, light blue wordmark.
    {
      name: "Cup",
      floor: "painted",
      floorColor: "#8E959C",
      key: MEM_N,
      lines: W,
      center: MEM_N,
      centerRing: MEM_B,
      apron: { color: MEM_N, text: "MEMPHIS", ink: MEM_B },
    },
    // City 2021–22 remix: midnight blue and Grizzlies gold on a dark floor.
    {
      name: "City · Remix",
      floor: "ebony",
      key: MEM_N,
      keyEdge: MEM_Y,
      lines: MEM_Y,
      center: MEM_N,
      centerRing: MEM_Y,
      apron: { color: K, text: "MEMPHIS", ink: MEM_Y },
    },
  ),
  CHA: ladder(
    // Honeycomb stained in the wood, a teal key, purple round the court.
    {
      name: "Home",
      floor: "honeycomb",
      key: CHA_T,
      lines: W,
      center: CHA_T,
      centerRing: CHA_P,
      apron: { color: CHA_P, text: "CHARLOTTE", ink: CHA_T },
    },
    // The Coliseum (1995): teal inside the arc, a purple key.
    {
      name: "Coliseum classic",
      floor: "maple",
      key: CHA_P,
      arc: CHA_T,
      lines: W,
      center: CHA_T,
      centerRing: CHA_P,
      apron: { color: CHA_T, text: "HORNETS", ink: CHA_P },
    },
    // Cup: teal floor, grey apron, purple wordmark.
    {
      name: "Cup",
      floor: "painted",
      floorColor: CHA_T,
      key: "#00606F",
      lines: W,
      center: CHA_P,
      centerRing: W,
      apron: { color: "#A1A1A4", text: "CHARLOTTE", ink: CHA_P },
    },
    // City 2020: mint cells inside the arc, graphite and gold.
    {
      name: "City · Buzz City",
      floor: "ebony",
      key: "#3B3B3B",
      keyEdge: "#C8A951",
      arc: `radial-gradient(circle,rgba(143,211,190,.55) 1.4px,transparent 1.9px) 0 0/7px 7px,rgba(143,211,190,.16)`,
      lines: CHA_M,
      center: "#3B3B3B",
      centerRing: "#C8A951",
      apron: { color: "#3B3B3B", text: "BUZZ CITY", ink: "#C8A951" },
    },
  ),
  BOS: ladder(
    // The parquet, a green key, green round the court.
    {
      name: "Home",
      floor: "parquet",
      key: BOS_G,
      lines: W,
      center: BOS_G,
      centerRing: W,
      apron: { color: BOS_G, text: "BOSTON", ink: W },
    },
    // Champions of Gold (Bill Russell): green key, gold edge, black round the court.
    {
      name: "Champions of Gold",
      floor: "parquet",
      key: BOS_G,
      keyEdge: BOS_T,
      lines: BOS_T,
      center: K,
      centerRing: BOS_T,
      apron: { color: K, text: "BOSTON", ink: BOS_T },
    },
    // 2023 Cup: dark green floor, a tan runway down the middle.
    {
      name: "Cup",
      floor: "painted",
      floorColor: "#0E5A2E",
      key: "#0E5A2E",
      runway: BOS_T,
      lines: W,
      center: BOS_T,
      centerRing: "#0E5A2E",
      apron: { color: "#0B4424", text: "BOSTON", ink: BOS_T },
    },
    // City 2024: action green on black.
    {
      name: "City · Action Green",
      floor: "ebony",
      key: "#00B140",
      lines: "#00B140",
      center: K,
      centerRing: "#00B140",
      apron: { color: K, text: "BOSTON", ink: "#00B140" },
    },
  ),
  GSW: ladder(
    // A light floor, the key and frame golden yellow, every line royal blue.
    {
      name: "Home",
      floor: "blonde",
      key: GSW_Y,
      lines: GSW_B,
      center: GSW_B,
      centerRing: GSW_Y,
      apron: { color: GSW_Y, text: "GOLDEN STATE", ink: GSW_B },
    },
    // Oakland Forever: the 2007 "We Believe" colors, navy and orange.
    {
      name: "We Believe (2007)",
      floor: "maple",
      key: "#0B2C5E",
      keyEdge: "#F26B21",
      lines: W,
      center: "#0B2C5E",
      centerRing: "#F26B21",
      apron: { color: "#0B2C5E", text: "OAKLAND", ink: "#F9A01B" },
    },
    // 2026 Cup: light grey floor, royal blue apron, gold wordmark.
    {
      name: "Cup",
      floor: "painted",
      floorColor: "#C9CDD2",
      key: GSW_B,
      lines: GSW_B,
      center: GSW_B,
      centerRing: GSW_Y,
      apron: { color: GSW_B, text: "GOLDEN STATE", ink: GSW_Y },
    },
    // The Town: Oakland's oak on black.
    {
      name: "City · The Town",
      floor: "ebony",
      key: GSW_Y,
      lines: W,
      center: K,
      centerRing: GSW_Y,
      apron: { color: K, text: "THE TOWN", ink: GSW_Y },
    },
  ),
  ATL: ladder(
    C({ n: "Home", k: "#C8102E", c: "#C8102E", r: W, b: K, t: "ATLANTA HAWKS", i: "#C1D32F" }),
    C({
      n: "Volt era (2015–20)",
      fc: undefined,
      k: "repeating-linear-gradient(60deg,#C8102E 0 6px,#A50D25 6px 12px)",
      c: "#C8102E",
      r: "#C1D32F",
      b: "#26282A",
      t: "HAWKS",
      i: "#C1D32F",
    }),
    C({ n: "Cup", f: "painted", fc: "#C8102E", k: "#A50D25", c: W, r: "#C8102E", b: "#FDB927", t: "HAWKS", i: K }),
    C({
      n: "City · Peachtree",
      f: "ebony",
      k: "#F4A582",
      l: "#F4A582",
      c: K,
      r: "#F4A582",
      b: K,
      t: "PEACHTREE",
      i: "#F4A582",
    }),
  ),
  CHI: ladder(
    C({ n: "Home", k: "#CE1141", l: K, c: "#CE1141", r: K, b: K, t: "CHICAGO BULLS", i: "#CE1141" }),
    C({
      n: "Chicago Stadium (1990s)",
      f: "herringbone",
      k: "#CE1141",
      c: K,
      r: "#CE1141",
      b: "#CE1141",
      t: "CHICAGO",
      i: K,
    }),
    C({
      n: "Cup · See Red (2023)",
      f: "painted",
      fc: "#CE1141",
      k: "#9E0C30",
      run: "#9E0C30",
      c: W,
      r: "#CE1141",
      b: K,
      t: "CHICAGO",
      i: W,
    }),
    C({
      n: "City · Windy City",
      f: "ebony",
      k: "#41B6E6",
      c: K,
      r: "#CE1141",
      b: K,
      t: "CHICAGO",
      i: W,
      s: ["#41B6E6", W, "#41B6E6"],
    }),
  ),
  CLE: ladder(
    C({
      n: "Home",
      k: "#860038",
      e: "#FDBB30",
      c: "#860038",
      r: "#FDBB30",
      b: "#6B4426",
      t: "CLEVELAND",
      i: "#FDBB30",
    }),
    C({
      n: "Defend the Land (2017–24)",
      k: "#860038",
      e: "#FDBB30",
      c: K,
      r: "#FDBB30",
      b: K,
      t: "CAVALIERS",
      i: "#860038",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#860038",
      k: "#6A002C",
      c: "#FDBB30",
      r: "#860038",
      b: "#FDBB30",
      t: "CLEVELAND",
      i: "#860038",
    }),
    C({
      n: "City · The Land",
      f: "ebony",
      k: "#860038",
      e: "#FDBB30",
      l: "#FDBB30",
      c: K,
      r: "#FDBB30",
      b: K,
      t: "THE LAND",
      i: "#FDBB30",
    }),
  ),
  DAL: ladder(
    C({ n: "Home", k: "#0064B1", c: "#0064B1", r: "#BBC4CA", b: "#002B5E", t: "DALLAS", i: W }),
    C({ n: "Hardwood Classic (1980)", k: "#00843D", c: "#0064B1", r: "#00843D", b: "#0064B1", t: "MAVERICKS", i: W }),
    C({ n: "Cup", f: "painted", fc: "#0064B1", k: "#004F8C", c: K, r: W, b: K, t: "DALLAS", i: W }),
    C({
      n: "City · Arts District",
      f: "ebony",
      k: "#78BE20",
      l: "#7FD3E6",
      c: K,
      r: "#78BE20",
      b: K,
      t: "DALLAS",
      i: "#78BE20",
      s: ["#7FD3E6"],
    }),
  ),
  DEN: ladder(
    C({
      n: "Home",
      k: "#0E2240",
      e: "#FEC524",
      arc: `linear-gradient(${DARK},${DARK})`,
      c: "#0E2240",
      r: "#FEC524",
      b: "#0E2240",
      t: "DENVER",
      i: "#FEC524",
    }),
    C({ n: "ABA classic", k: "#E56020", c: "#E56020", r: "#0E2240", b: "#B8662E", t: "DENVER", i: W }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#8B2131",
      k: "#6E1A27",
      c: "#FEC524",
      r: "#8B2131",
      b: "#FEC524",
      t: "DENVER",
      i: "#0E2240",
    }),
    C({
      n: "City · Rainbow",
      f: "ebony",
      k: "#0E2240",
      e: "#FEC524",
      c: K,
      r: "#FEC524",
      b: K,
      t: "DENVER",
      i: W,
      s: ["#C8102E", "#E56020", "#FEC524", "#00843D", "#1D428A"],
    }),
  ),
  DET: ladder(
    C({ n: "Home", k: "#1D42BA", e: "#C8102E", c: "#C8102E", r: "#1D42BA", b: "#C8102E", t: "PISTONS", i: W }),
    C({ n: "Teal era (1996–2001)", k: "#00A3AD", e: "#8B1E3F", c: K, r: "#00A3AD", b: K, t: "DETROIT", i: "#00A3AD" }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#1D42BA",
      k: "#15328F",
      c: "#C8102E",
      r: W,
      b: "#C8102E",
      t: "PISTONS",
      i: W,
      s: [W, "#1D42BA"],
    }),
    C({ n: "City · 313", f: "ebony", k: "#C8102E", c: K, r: "#1D42BA", b: K, t: "313", i: "#C8102E" }),
  ),
  HOU: ladder(
    C({ n: "Home", k: "rgba(0,0,0,0)", l: "#CE1141", c: "#CE1141", r: W, b: K, t: "HOUSTON", i: "#CE1141" }),
    C({
      n: "Clutch City (1994–95)",
      k: "#1D428A",
      e: "#CE1141",
      c: "#CE1141",
      r: "#FDB927",
      b: "#CE1141",
      t: "ROCKETS",
      i: W,
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#CE1141",
      k: "#A50E35",
      c: "#FDB927",
      r: "#CE1141",
      b: "#3A3D40",
      t: "HOUSTON",
      i: "#CE1141",
    }),
    C({ n: "City · Clutch City", f: "ebony", k: "#CE1141", c: K, r: "#FDB927", b: K, t: "CLUTCH CITY", i: "#FDB927" }),
  ),
  IND: ladder(
    C({ n: "Home", k: "#002D62", e: "#FDBB30", c: "#002D62", r: "#FDBB30", b: "#002D62", t: "INDIANA", i: "#FDBB30" }),
    C({
      n: "ABA classic",
      f: "blonde",
      k: "#FDBB30",
      l: "#002D62",
      c: "#002D62",
      r: "#FDBB30",
      b: "#FDBB30",
      t: "PACERS",
      i: "#002D62",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#002D62",
      k: "#00244F",
      c: "#FDBB30",
      r: "#002D62",
      b: "#FDBB30",
      t: "INDIANA",
      i: "#002D62",
      s: ["#002D62"],
    }),
    C({
      n: "City · Checkered flag",
      f: "ebony",
      k: "#FDBB30",
      c: K,
      r: "#FDBB30",
      b: K,
      t: "INDIANA",
      i: W,
      s: [W, K, W],
    }),
  ),
  LAC: ladder(
    C({ n: "Home", k: "#1D428A", e: "#C8102E", c: "#1D428A", r: "#BEC0C2", b: "#1D428A", t: "LA CLIPPERS", i: W }),
    C({
      n: "Buffalo Braves throwback",
      k: "#6CACE4",
      e: "#F58025",
      c: K,
      r: "#6CACE4",
      b: K,
      t: "BUFFALO",
      i: "#6CACE4",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#1D428A",
      k: "#17346E",
      c: "#C8102E",
      r: W,
      b: "#6CACE4",
      t: "LOS ANGELES",
      i: W,
    }),
    C({
      n: "City · Make Waves",
      f: "ebony",
      k: "#6CACE4",
      c: K,
      r: "#C8102E",
      b: K,
      t: "CLIPPERS",
      i: "#6CACE4",
      s: ["#C8102E", "#1D428A"],
    }),
  ),
  MIL: ladder(
    C({
      n: "Home",
      k: "#00471B",
      arc: `linear-gradient(${DARK},${DARK})`,
      c: "#00471B",
      r: "#EEE1C6",
      b: "#00471B",
      t: "MILWAUKEE",
      i: "#EEE1C6",
    }),
    C({
      n: "MECCA (1977)",
      f: "blonde",
      k: "#00471B",
      e: "#E56020",
      arc: "linear-gradient(115deg,rgba(229,96,32,.0) 0 30%,rgba(120,60,20,.35) 30% 45%,rgba(0,0,0,0) 45% 55%,rgba(120,60,20,.35) 55% 70%,rgba(0,0,0,0) 70%)",
      c: "#E56020",
      r: "#00471B",
      b: "#00471B",
      t: "BUCKS",
      i: "#E56020",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#00471B",
      k: "#003615",
      c: "#EEE1C6",
      r: "#00471B",
      b: "#EEE1C6",
      t: "MILWAUKEE",
      i: K,
    }),
    C({
      n: "City · Cream City",
      f: "ebony",
      k: "#EEE1C6",
      l: "#EEE1C6",
      c: K,
      r: "#0077C0",
      b: K,
      t: "CREAM CITY",
      i: "#EEE1C6",
    }),
  ),
  MIN: ladder(
    C({ n: "Home", k: "#9EA2A2", l: K, c: "#0C2340", r: "#9EA2A2", b: "#0C2340", t: "MINNESOTA", i: W }),
    C({ n: "Statement (dark wood)", f: "herringbone", k: K, c: K, r: "#78BE20", b: K, t: "WOLVES", i: "#78BE20" }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#C9CDD2",
      k: "#0C2340",
      l: "#0C2340",
      c: "#236192",
      r: "#78BE20",
      b: "#236192",
      t: "MINNESOTA",
      i: W,
    }),
    C({
      n: "City · Northern Lights",
      f: "ebony",
      k: "linear-gradient(180deg,#2BC48A,#236192)",
      c: K,
      r: "#2BC48A",
      b: K,
      t: "MINNESOTA",
      i: "#2BC48A",
      s: ["#2BC48A", "#8E5BD0"],
    }),
  ),
  NOP: ladder(
    C({
      n: "Home",
      k: "#0C2340",
      e: "#C29B4E",
      arc: `linear-gradient(${DARK},${DARK})`,
      c: "#0C2340",
      r: "#C8102E",
      b: "#0C2340",
      t: "NEW ORLEANS",
      i: "#C29B4E",
    }),
    C({
      n: "Mardi Gras",
      k: "#5B2C83",
      e: "#007A3D",
      c: "#C29B4E",
      r: "#007A3D",
      b: "#5B2C83",
      t: "PELICANS",
      i: "#C29B4E",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#0C2340",
      k: "#081A30",
      c: "#C29B4E",
      r: "#0C2340",
      b: "#C29B4E",
      t: "CRESCENT CITY",
      i: W,
    }),
    C({ n: "City · NOLA", f: "ebony", k: "#C8102E", l: "#C29B4E", c: K, r: "#C29B4E", b: K, t: "NOLA", i: "#C29B4E" }),
  ),
  NYK: ladder(
    C({
      n: "Home",
      k: "#006BB6",
      e: "#F58426",
      c: "#006BB6",
      r: "#F58426",
      b: "#006BB6",
      t: "NEW YORK KNICKS",
      i: "#F58426",
    }),
    C({
      n: "Orange paint (2000s)",
      k: "#F58426",
      e: "#006BB6",
      c: "#F58426",
      r: "#006BB6",
      b: "#006BB6",
      t: "KNICKS",
      i: W,
    }),
    C({ n: "Cup", f: "painted", fc: "#006BB6", k: "#00548F", c: "#F58426", r: W, b: "#F58426", t: "NEW YORK", i: W }),
    C({
      n: "City · Big Apple",
      f: "ebony",
      k: "#006BB6",
      e: "#F58426",
      l: "#F58426",
      c: K,
      r: "#F58426",
      b: K,
      t: "NEW YORK",
      i: "#F58426",
    }),
  ),
  OKC: ladder(
    C({ n: "Home", f: "blonde", k: "#007AC1", c: "#007AC1", r: "#EF3B24", b: "#007AC1", t: "OKLAHOMA CITY", i: W }),
    C({
      n: "Sunset",
      k: "#EF3B24",
      e: "#002D62",
      c: "#002D62",
      r: "#FDBB30",
      b: "#002D62",
      t: "THUNDER",
      i: "#EF3B24",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#002D62",
      k: "#00244F",
      c: "#007AC1",
      r: W,
      b: "#007AC1",
      t: "OKLAHOMA CITY",
      i: W,
    }),
    C({
      n: "City · Lightning",
      f: "ebony",
      k: "#007AC1",
      l: "#FDBB30",
      c: K,
      r: "#FDBB30",
      b: K,
      t: "OKC",
      i: "#FDBB30",
      s: ["#EF3B24"],
    }),
  ),
  ORL: ladder(
    C({ n: "Home", f: "parquet", k: "#0077C0", c: "#0077C0", r: K, b: K, t: "ORLANDO MAGIC", i: "#0077C0" }),
    C({
      n: "Pinstripes (1990s)",
      k: K,
      e: "#0077C0",
      c: "#0077C0",
      r: "#C4CED4",
      b: "#0077C0",
      t: "MAGIC",
      i: W,
      s: [K, W],
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#C9CDD2",
      k: "#0077C0",
      l: "#0077C0",
      c: "#0077C0",
      r: K,
      b: "#0077C0",
      t: "ORLANDO",
      i: W,
      s: [W],
    }),
    C({
      n: "City · Stars",
      f: "ebony",
      k: "radial-gradient(circle,#C4CED4 1.2px,transparent 1.7px) 0 0/8px 8px,#0077C0",
      c: K,
      r: "#0077C0",
      b: K,
      t: "ORLANDO",
      i: "#0077C0",
    }),
  ),
  PHI: ladder(
    C({ n: "Home", k: "#006BB6", e: "#ED174C", c: "#006BB6", r: "#ED174C", b: "#006BB6", t: "PHILADELPHIA", i: W }),
    C({
      n: "Syracuse Nationals throwback",
      k: "#ED174C",
      e: "#002B5C",
      c: "#002B5C",
      r: "#ED174C",
      b: "#002B5C",
      t: "SYRACUSE",
      i: W,
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#006BB6",
      k: "#00548F",
      c: "#ED174C",
      r: W,
      b: "#002B5C",
      t: "PHILADELPHIA",
      i: W,
    }),
    C({
      n: "City · Brotherly Love",
      f: "ebony",
      k: "#ED174C",
      c: K,
      r: "#006BB6",
      b: K,
      t: "PHILLY",
      i: W,
      s: ["#006BB6"],
    }),
  ),
  PHX: ladder(
    C({
      n: "Home",
      k: "#1D1160",
      e: "#E56020",
      three: "#1D1160",
      arc: `linear-gradient(${DARK},${DARK})`,
      c: "#E56020",
      r: "#1D1160",
      b: "#1D1160",
      t: "PHOENIX SUNS",
      i: "#E56020",
    }),
    C({
      n: "Barkley era (1993)",
      k: "#E56020",
      e: "#1D1160",
      c: "#1D1160",
      r: "#E56020",
      b: "#1D1160",
      t: "SUNS",
      i: "#E56020",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#C1440E",
      k: "#9E380B",
      c: "#1D1160",
      r: "#E56020",
      b: "#1D1160",
      t: "PHOENIX",
      i: W,
    }),
    C({
      n: "City · The Valley",
      f: "ebony",
      k: "linear-gradient(180deg,#E56020,#63258F)",
      c: K,
      r: "#E56020",
      b: K,
      t: "THE VALLEY",
      i: "#E56020",
    }),
  ),
  POR: ladder(
    C({
      n: "Home",
      f: "herringbone",
      k: K,
      e: "#E03A3E",
      arc: MAPLE_CSS,
      c: K,
      r: "#E03A3E",
      b: K,
      t: "RIP CITY",
      i: "#E03A3E",
    }),
    C({ n: "Memorial Coliseum (1977)", k: "#E03A3E", c: "#E03A3E", r: K, b: K, t: "TRAIL BLAZERS", i: W }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#8E9399",
      k: K,
      c: "#E03A3E",
      r: W,
      b: K,
      t: "TRAIL BLAZERS",
      i: W,
      s: ["#E03A3E"],
    }),
    C({
      n: "City · Stumptown",
      f: "ebony",
      k: "#E03A3E",
      c: K,
      r: "#E03A3E",
      b: K,
      t: "RIP CITY",
      i: W,
      s: ["#E03A3E", K, W],
    }),
  ),
  SAC: ladder(
    C({ n: "Home", k: "#5A2D81", c: "#5A2D81", r: "#63727A", b: K, t: "SACRAMENTO", i: "#9B6FC1" }),
    C({
      n: "Cincinnati Royals throwback",
      k: "#1D428A",
      e: "#C8102E",
      c: "#1D428A",
      r: "#C8102E",
      b: "#1D428A",
      t: "CINCINNATI",
      i: W,
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#8E9399",
      k: "#5A2D81",
      c: "#5A2D81",
      r: W,
      b: "#5A2D81",
      t: "SACRAMENTO",
      i: W,
      s: [K, "#5A2D81"],
    }),
    C({
      n: "City · Sactown",
      f: "ebony",
      k: "#5A2D81",
      l: "#63B5E5",
      c: K,
      r: "#63B5E5",
      b: K,
      t: "SACTOWN",
      i: "#63B5E5",
    }),
  ),
  TOR: ladder(
    C({ n: "Home", k: "#CE1141", c: K, r: "#CE1141", b: K, t: "WE THE NORTH", i: W }),
    C({
      n: "Purple dino (1995–2000)",
      k: "#753BBD",
      e: "#CE1141",
      c: "#753BBD",
      r: "#CE1141",
      b: K,
      t: "RAPTORS",
      i: "#A27EDB",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#C9CDD2",
      k: "#CE1141",
      l: "#CE1141",
      c: "#CE1141",
      r: W,
      b: "#CE1141",
      t: "TORONTO",
      i: W,
    }),
    C({
      n: "City · North",
      f: "ebony",
      k: "#B4975A",
      l: "#B4975A",
      c: K,
      r: "#B4975A",
      b: K,
      t: "THE NORTH",
      i: "#B4975A",
    }),
  ),
  UTA: ladder(
    C({ n: "Home", k: "#3E2680", c: "#3E2680", r: "#00A9B5", b: K, t: "UTAH JAZZ", i: W }),
    C({
      n: "Mountains (1996–2004)",
      k: "#3E2680",
      e: "#B87333",
      c: "#00A9B5",
      r: "#3E2680",
      b: "#00A9B5",
      t: "UTAH",
      i: "#3E2680",
    }),
    C({ n: "Cup", f: "painted", fc: "#3E2680", k: "#2F1D63", c: "#00A9B5", r: W, b: "#8FD0EF", t: "UTAH JAZZ", i: K }),
    C({
      n: "City · Sunset",
      f: "ebony",
      k: "linear-gradient(180deg,#F9A01B,#C8102E,#3E2680)",
      c: K,
      r: "#F9A01B",
      b: K,
      t: "UTAH",
      i: "#F9A01B",
    }),
  ),
  WAS: ladder(
    C({ n: "Home", k: "#002B5C", e: "#E31837", c: "#002B5C", r: "#E31837", b: "#E31837", t: "WASHINGTON", i: W }),
    C({
      n: "Bullets throwback",
      k: "#E31837",
      e: "#002B5C",
      c: "#E31837",
      r: W,
      b: "#002B5C",
      t: "BULLETS",
      i: W,
      s: [W, "#E31837"],
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#E31837",
      k: "#BA1430",
      c: "#002B5C",
      r: W,
      b: "#9AA0A6",
      t: "WASHINGTON",
      i: "#002B5C",
    }),
    C({
      n: "City · Cherry Blossom",
      f: "ebony",
      k: "#F4B6C8",
      l: "#F4B6C8",
      c: K,
      r: "#F4B6C8",
      b: K,
      t: "D.C.",
      i: "#F4B6C8",
    }),
  ),
  // The two retro teams: real courts where there were any, the rest in their colors.
  SEA: ladder(
    C({
      n: "KeyArena (1990s)",
      k: "#00653A",
      e: "#FFC200",
      c: "#00653A",
      r: "#FFC200",
      b: "#00653A",
      t: "SONICS",
      i: "#FFC200",
    }),
    C({
      n: "1979 champions",
      k: "#FFC200",
      e: "#00653A",
      c: "#FFC200",
      r: "#00653A",
      b: "#00653A",
      t: "SEATTLE",
      i: "#FFC200",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#00653A",
      k: "#004F2D",
      c: "#FFC200",
      r: "#00653A",
      b: "#FFC200",
      t: "SEATTLE",
      i: "#00653A",
    }),
    C({
      n: "City · Emerald City",
      f: "ebony",
      k: "#00653A",
      e: "#FFC200",
      l: "#FFC200",
      c: K,
      r: "#FFC200",
      b: K,
      t: "EMERALD CITY",
      i: "#FFC200",
    }),
  ),
  CHB: ladder(
    C({
      n: "Bobcats home (2004–14)",
      k: "#F26532",
      e: "#1D428A",
      c: "#1D428A",
      r: "#F26532",
      b: "#1D428A",
      t: "CHARLOTTE",
      i: "#F26532",
    }),
    C({
      n: "First season (2004)",
      k: "#1D428A",
      e: "#F26532",
      c: "#F26532",
      r: "#1D428A",
      b: "#F26532",
      t: "BOBCATS",
      i: "#1D428A",
    }),
    C({
      n: "Cup",
      f: "painted",
      fc: "#F26532",
      k: "#D4501F",
      c: "#1D428A",
      r: W,
      b: "#1D428A",
      t: "BOBCATS",
      i: "#F26532",
    }),
    C({
      n: "City · Queen City",
      f: "ebony",
      k: "#F26532",
      l: "#8FB8DE",
      c: K,
      r: "#F26532",
      b: K,
      t: "QUEEN CITY",
      i: "#F26532",
    }),
  ),
};

/**
 * Each team's two main colors (its Blacktop), its honors and its local park. Titles through the 2026 Finals; Finals
 * appearances and Cup wins through the 2026 Cup (Lakers 2023, Bucks 2024, Knicks 2025, Celtics 2026); retired
 * numbers from SI's list (Nov 2026), less Bill Russell's league-wide 6. The SuperSonics' Finals and numbers are
 * theirs, not the Thunder's.
 */
const TEAM_EXTRAS: Record<
  string,
  {
    a: string;
    b: string;
    titles: number;
    finals: number;
    cups: number;
    retired: number;
    park: { name: string; band: string; texture?: string; fence?: boolean; surface?: string };
  }
> = {
  LAL: {
    a: "#552583",
    b: "#FDB927",
    titles: 17,
    finals: 32,
    cups: 1,
    retired: 14,
    park: { name: "VENICE BEACH", band: "#D9C08A", texture: SAND, fence: false, surface: "#55595D" },
  },
  MIA: {
    a: "#98002E",
    b: "#F9A01B",
    titles: 3,
    finals: 7,
    cups: 0,
    retired: 7,
    park: { name: "SOUTH BEACH", band: "#F2B8C6", texture: SAND_LIGHT, fence: false, surface: "#55595D" },
  },
  SAS: {
    a: "#0A0A0A",
    b: "#C4CED4",
    titles: 5,
    finals: 7,
    cups: 0,
    retired: 10,
    park: { name: "HEMISFAIR", band: "#D8CCB2", texture: LIMESTONE, fence: false },
  },
  BKN: {
    a: "#0A0A0A",
    b: "#FFFFFF",
    titles: 0,
    finals: 2,
    cups: 0,
    retired: 7,
    park: { name: "BROOKLYN", band: "#2F5D3A" },
  },
  MEM: {
    a: "#12173F",
    b: "#7D9BC1",
    titles: 0,
    finals: 0,
    cups: 0,
    retired: 3,
    park: { name: "ORANGE MOUND", band: "#26282A" },
  },
  CHA: {
    a: "#00788C",
    b: "#1D1160",
    titles: 0,
    finals: 0,
    cups: 0,
    retired: 3,
    park: { name: "QUEEN CITY", band: "#26282A" },
  },
  BOS: {
    a: "#007A33",
    b: "#FFFFFF",
    titles: 18,
    finals: 23,
    cups: 1,
    retired: 23,
    park: { name: "SOUTH END", band: "#8E3B2A", texture: BRICK, fence: false },
  },
  GSW: {
    a: "#1D428A",
    b: "#FFC72C",
    titles: 7,
    finals: 12,
    cups: 0,
    retired: 7,
    park: { name: "MOSSWOOD", band: "#9AA1A8", surface: "#43484C" },
  },
  ATL: {
    a: "#C8102E",
    b: "#C1D32F",
    titles: 1,
    finals: 4,
    cups: 0,
    retired: 5,
    park: { name: "OLD FOURTH WARD", band: "#26282A" },
  },
  CHI: {
    a: "#CE1141",
    b: "#0A0A0A",
    titles: 6,
    finals: 6,
    cups: 0,
    retired: 5,
    park: { name: "WEST SIDE", band: "#26282A" },
  },
  CLE: {
    a: "#860038",
    b: "#FDBB30",
    titles: 1,
    finals: 5,
    cups: 0,
    retired: 7,
    park: { name: "THE LAND", band: "#26282A" },
  },
  DAL: {
    a: "#0064B1",
    b: "#BBC4CA",
    titles: 1,
    finals: 3,
    cups: 0,
    retired: 6,
    park: { name: "DEEP ELLUM", band: "#8E3B2A", texture: BRICK, fence: false },
  },
  DEN: {
    a: "#0E2240",
    b: "#FEC524",
    titles: 1,
    finals: 1,
    cups: 0,
    retired: 6,
    park: { name: "RED ROCKS", band: "#A4482E", texture: LIMESTONE, fence: false },
  },
  DET: {
    a: "#1D42BA",
    b: "#C8102E",
    titles: 3,
    finals: 7,
    cups: 0,
    retired: 11,
    park: { name: "MOTOR CITY", band: "#26282A" },
  },
  HOU: {
    a: "#CE1141",
    b: "#C4CED4",
    titles: 2,
    finals: 4,
    cups: 0,
    retired: 7,
    park: { name: "THIRD WARD", band: "#26282A" },
  },
  IND: {
    a: "#002D62",
    b: "#FDBB30",
    titles: 0,
    finals: 2,
    cups: 0,
    retired: 4,
    park: { name: "HOOSIER BARN", band: "#8E2E22", texture: BRICK, fence: false },
  },
  LAC: {
    a: "#1D428A",
    b: "#C8102E",
    titles: 0,
    finals: 0,
    cups: 0,
    retired: 0,
    park: { name: "INGLEWOOD", band: "#26282A" },
  },
  MIL: {
    a: "#00471B",
    b: "#EEE1C6",
    titles: 2,
    finals: 3,
    cups: 1,
    retired: 9,
    park: { name: "BRONZEVILLE", band: "#7A3A26", texture: BRICK, fence: false },
  },
  MIN: {
    a: "#0C2340",
    b: "#78BE20",
    titles: 0,
    finals: 0,
    cups: 0,
    retired: 2,
    park: { name: "LAKE STREET", band: "#DDE3E8", texture: SAND_LIGHT },
  },
  NOP: {
    a: "#0C2340",
    b: "#C29B4E",
    titles: 0,
    finals: 0,
    cups: 0,
    retired: 1,
    park: { name: "FRENCH QUARTER", band: "#2C2C2C", texture: BRICK },
  },
  NYK: {
    a: "#006BB6",
    b: "#F58426",
    titles: 3,
    finals: 9,
    cups: 1,
    retired: 8,
    park: { name: "RUCKER PARK", band: "#2F5D3A" },
  },
  OKC: {
    a: "#007AC1",
    b: "#EF3B24",
    titles: 1,
    finals: 2,
    cups: 0,
    retired: 2,
    park: { name: "BRICKTOWN", band: "#8E3B2A", texture: BRICK, fence: false },
  },
  ORL: {
    a: "#0077C0",
    b: "#C4CED4",
    titles: 0,
    finals: 2,
    cups: 0,
    retired: 2,
    park: { name: "LAKE EOLA", band: "#26282A" },
  },
  PHI: {
    a: "#006BB6",
    b: "#ED174C",
    titles: 3,
    finals: 9,
    cups: 0,
    retired: 10,
    park: { name: "SOUTH PHILLY", band: "#26282A" },
  },
  PHX: {
    a: "#1D1160",
    b: "#E56020",
    titles: 0,
    finals: 3,
    cups: 0,
    retired: 12,
    park: { name: "THE DESERT", band: "#C8996B", texture: SAND, fence: false },
  },
  POR: {
    a: "#E03A3E",
    b: "#0A0A0A",
    titles: 1,
    finals: 3,
    cups: 0,
    retired: 12,
    park: { name: "IRVING PARK", band: "#2F5D3A" },
  },
  SAC: {
    a: "#5A2D81",
    b: "#63727A",
    titles: 1,
    finals: 1,
    cups: 0,
    retired: 11,
    park: { name: "OAK PARK", band: "#26282A" },
  },
  TOR: {
    a: "#CE1141",
    b: "#0A0A0A",
    titles: 1,
    finals: 1,
    cups: 0,
    retired: 2,
    park: { name: "REGENT PARK", band: "#26282A" },
  },
  UTA: {
    a: "#3E2680",
    b: "#00A9B5",
    titles: 0,
    finals: 2,
    cups: 0,
    retired: 9,
    park: { name: "WASATCH", band: "#9AA1A8", texture: LIMESTONE, fence: false },
  },
  WAS: {
    a: "#002B5C",
    b: "#E31837",
    titles: 1,
    finals: 4,
    cups: 0,
    retired: 5,
    park: { name: "BARRY FARM", band: "#26282A" },
  },
  SEA: {
    a: "#00653A",
    b: "#FFC200",
    titles: 1,
    finals: 3,
    cups: 0,
    retired: 6,
    park: { name: "GREEN LAKE", band: "#2F5D3A" },
  },
  CHB: {
    a: "#F26532",
    b: "#1D428A",
    titles: 0,
    finals: 0,
    cups: 0,
    retired: 0,
    park: { name: "NODA", band: "#26282A" },
  },
};

/** A team's Blacktop: a park court named for a part of its city, the lane in its color. */
function blacktop(team: string): CourtLook {
  const { a, b, park } = TEAM_EXTRAS[team];
  return {
    name: "Blacktop",
    floor: "asphalt",
    ...(park.surface ? { floorColor: park.surface } : {}),
    key: a === K ? "#2A2A2A" : a,
    lines: W,
    center: a === K ? b : a,
    centerRing: b,
    apron: {
      color: park.band,
      text: park.name,
      ink: b === W || b === K ? W : b,
      ...(park.texture ? { texture: park.texture } : {}),
    },
    outdoor: true,
    ...(park.fence === false ? { fence: false } : {}),
  };
}

/** A team's five tiers: its floors, the Blacktop at III, its honors on the four arena floors. */
function teamLadder(team: string): Ladder {
  const [home, alt, , cup, city] = TEAM_LADDERS[team];
  const x = TEAM_EXTRAS[team];
  const honors: CourtHonors = {
    titles: x.titles,
    cups: x.cups,
    finalsLost: Math.max(0, x.finals - x.titles),
    retired: x.retired,
  };
  const withHonors = (l: CourtLook): CourtLook => ({ ...l, honors });
  return [withHonors(home), withHonors(alt), blacktop(team), withHonors(cup), withHonors(city)];
}

const shade = (c: string, t: number) => mix(c, "#000000", t);

/** A solid court's five tiers: Home, Alternate (dark shade, light edge), Blacktop, Cup (painted), City (black). */
function solidLadder(label: string, color: string, dark: string): CourtLook[] {
  const text = label.toUpperCase();
  return [
    {
      name: "Home",
      floor: "maple",
      key: color,
      lines: W,
      center: color,
      centerRing: dark,
      apron: { color: dark, text, ink: color },
    },
    {
      name: "Alternate",
      floor: "maple",
      key: shade(color, 0.35),
      keyEdge: mix(color, "#FFFFFF", 0.45),
      lines: W,
      center: shade(color, 0.35),
      centerRing: mix(color, "#FFFFFF", 0.45),
      apron: { color: shade(color, 0.35), text, ink: mix(color, "#FFFFFF", 0.45) },
    },
    {
      name: "Blacktop",
      floor: "asphalt",
      key: color,
      lines: W,
      center: color,
      centerRing: dark,
      apron: { color: "#26282A", text, ink: color },
      outdoor: true,
    },
    {
      name: "Cup",
      floor: "painted",
      floorColor: color,
      key: shade(color, 0.22),
      lines: W,
      center: dark,
      centerRing: color,
      apron: { color: dark, text, ink: color },
    },
    {
      name: "City",
      floor: "ebony",
      key: color,
      lines: color,
      center: K,
      centerRing: color,
      apron: { color: K, text, ink: color },
    },
  ];
}

/** A Premium court's five tiers in its gradient. */
function premiumLadder(label: string, colors: readonly string[]): CourtLook[] {
  const text = label.toUpperCase();
  const lane = `linear-gradient(180deg,${colors.join(",")})`;
  const across = `linear-gradient(90deg,${colors.join(",")})`;
  const first = colors[0];
  const last = colors[colors.length - 1];
  const dark = shade(last, 0.55);
  return [
    {
      name: "Home",
      floor: "maple",
      key: lane,
      lines: W,
      center: first,
      centerRing: last,
      apron: { color: dark, text, ink: first },
    },
    {
      name: "Alternate",
      floor: "maple",
      key: lane,
      lines: W,
      center: last,
      centerRing: first,
      apron: { color: first, text, ink: W, texture: across },
    },
    {
      name: "Blacktop",
      floor: "asphalt",
      key: lane,
      lines: W,
      center: first,
      centerRing: last,
      apron: { color: "#26282A", text, ink: first },
      outdoor: true,
    },
    {
      name: "Cup",
      floor: "painted",
      floorColor: `linear-gradient(135deg,${colors.join(",")})`,
      key: `linear-gradient(180deg,${colors.map((c) => shade(c, 0.25)).join(",")})`,
      lines: W,
      center: dark,
      centerRing: first,
      apron: { color: dark, text, ink: first },
    },
    {
      name: "City",
      floor: "ebony",
      key: lane,
      lines: first,
      center: K,
      centerRing: first,
      apron: { color: K, text, ink: first },
    },
  ];
}

/** A practice kit's court: a plain maple gym, the lane in the kit's color. */
function kitCourt(base: string, lane?: string): CourtLook {
  const c = lane ?? base;
  return { name: "Practice gym", floor: "maple", key: c, lines: W, center: c, apron: { color: c, text: "", ink: W } };
}

export type CourtKind = "kit" | "solid" | "team" | "premium";

export interface Court {
  label: string;
  kind: CourtKind;
  /** Tiers I to V (a kit has just I). */
  tiers: readonly CourtLook[];
}

/** Every court, by id: the kits, the twelve solids, the teams (franchises COSMETIC_TEAMS), the sixteen Premium. */
export const COURTS: Record<string, Court> = {
  ...Object.fromEntries(
    KITS.map((k) => [kitKey(k.id), { label: k.label, kind: "kit", tiers: [kitCourt(k.base, k.lane)] } satisfies Court]),
  ),
  ...Object.fromEntries(
    SOLID_NAMES.map(([id, label, color, dark]) => [
      id,
      { label, kind: "solid", tiers: solidLadder(label, color, dark) } satisfies Court,
    ]),
  ),
  ...Object.fromEntries(
    COSMETIC_TEAMS.map((t) => [t.id, { label: t.team, kind: "team", tiers: teamLadder(t.id) } satisfies Court]),
  ),
  ...Object.fromEntries(
    PREMIUM_NAMES.map(([id, label, colors]) => [
      id.toLowerCase(),
      { label, kind: "premium", tiers: premiumLadder(label, colors) } satisfies Court,
    ]),
  ),
};

/** A court by id: only the table's own entries ("toString" isn't one). */
export const courtOf = (id: string | undefined): Court | undefined =>
  id && Object.prototype.hasOwnProperty.call(COURTS, id) ? COURTS[id] : undefined;

/** A court at a tier (a kit at its one look; past a court's last tier, its last). */
export function courtLook(id: string | undefined, tier: Tier = 1): CourtLook | undefined {
  const court = courtOf(id);
  return court?.tiers[Math.min(tier, court.tiers.length) - 1];
}

/** What each tier is, for the locker's tier chips: the same five floors for every court that has tiers. */
export const COURT_TIER_BLURBS: Record<2 | 3 | 4 | 5, string> = {
  2: "alternate floor",
  3: "blacktop",
  4: "Cup floor",
  5: "City floor",
};

/** The Premium courts' ids, in the name colors' order. */
export const PREMIUM_COURT_IDS: readonly string[] = PREMIUM_NAMES.map(([id]) => id.toLowerCase());

/** The solid courts' ids, in the name colors' order. */
export const SOLID_COURT_IDS: readonly string[] = SOLID_NAMES.map(([id]) => id);
