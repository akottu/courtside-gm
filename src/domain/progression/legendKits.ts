import type { JerseyKit, KitPattern } from "./jerseyKits";

/**
 * Legends' jerseys as they really were, where the team's era kits (src/domain/players/jerseyEras) are only
 * approximate, researched team by team: an era's home, road and alternate, and its City jersey. Where an era had no
 * alternate or City jersey, the one here is designed in that era's style. From 2017-18 every season had its own City
 * jersey, so those are by legend jersey key (LEGEND_CITY). Eras not listed here use their era kits, and a City
 * jersey designed from them (jerseyKits designedCity).
 *
 * Keys: "<team>|<era label>" as jerseyEras names them ("Lakers|Showtime").
 */

/** A kit: body, trim, inner, word and its color and outline, number and outline, pattern and accent. */
const k = (
  body: string,
  trim: string,
  inner: string,
  word: string,
  wordColor: string,
  wordOutline: string,
  num: string,
  numOutline: string,
  pattern: KitPattern = "none",
  accent?: string,
): JerseyKit => ({
  body,
  trim,
  inner,
  pattern,
  ...(accent ? { accent } : {}),
  word,
  wordColor,
  wordOutline,
  num,
  numOutline,
});

const W = "#FFFFFF";
const K = "#111111";
const P = "#552583";
const G = "#FDB927";
const PB = "#7BAFD4";
const MN = "#1D3E8E";

export interface EraKits {
  home?: JerseyKit;
  away?: JerseyKit;
  alt?: JerseyKit;
  city?: JerseyKit;
}

export const LEGEND_KITS: Record<string, EraKits> = {
  // Minneapolis: white with powder blue and gold at home, powder blue with gold and MPLS on the road.
  "Lakers|Minneapolis": {
    home: k(W, PB, G, "LAKERS", MN, G, MN, G),
    away: k(PB, G, W, "MPLS", W, G, W, G),
    alt: k(G, PB, W, "MINNEAPOLIS", MN, W, MN, W), // designed
    city: k(MN, PB, W, "MINNEAPOLIS", W, PB, W, PB, "zig", PB), // designed: the City of Lakes
  },
  // The Forum: gold at home with white numbers shadowed purple; Forum blue (purple) on the road.
  "Lakers|Forum": {
    home: k(G, P, W, "LAKERS", P, W, W, P),
    away: k(P, G, W, "LAKERS", G, W, W, G),
    alt: k(W, P, G, "LOS ANGELES", P, G, P, G), // designed
    city: k(P, G, W, "INGLEWOOD", G, W, G, W, "pins", G), // designed
  },
  // Showtime: purple numbers with white shadows on gold (from 1978-79), gold on purple.
  "Lakers|Showtime": {
    home: k(G, P, W, "LAKERS", P, W, P, W),
    away: k(P, G, W, "LAKERS", G, W, G, W),
    alt: k(W, G, P, "LAKERS", P, G, P, G), // designed
    city: k(K, G, P, "SHOWTIME", G, P, G, P, "panels", P), // designed
  },
  // From 1999-2000: purple numbers outlined white on gold, side stripes; the white "Sunday" alternate from 2002-03; "Hollywood
  // Nights" black (2013-17) as the City jersey.
  "Lakers|Kobe era": {
    home: k(G, P, W, "LAKERS", P, W, P, W, "panels", P),
    away: k(P, G, W, "LAKERS", G, W, G, W, "panels", G),
    alt: k(W, G, P, "LAKERS", G, P, G, P),
    city: k(K, G, P, "LAKERS", G, P, P, G),
  },
  // Nike: Association white, Icon gold, Statement purple with black side stripes.
  "Lakers|Modern": {
    home: k(W, P, G, "LAKERS", P, G, P, G),
    away: k(G, P, W, "LAKERS", P, W, P, W),
    alt: k(P, G, K, "LAKERS", G, W, G, W, "panels", K),
  },
};

/** Each legend jersey's own season's City jersey (2017-18 on), by its locker key. */
export const LEGEND_CITY: Record<string, JerseyKit> = {
  // 2019-20 (Shaq): gold, white letters and numbers shadowed purple.
  "2-lakers-23": k(G, P, W, "LAKERS", W, P, W, P),
  "47": k(G, P, W, "LAKERS", W, P, W, P),
  // 2022-23: white, a purple Los Angeles, black numbers.
  "2-lakers-6": k(W, P, K, "LOS ANGELES", P, W, K, P),
  // 2025-26 (California Dream): black, gold letters, purple numbers.
  "43-lakers-77": k(K, G, P, "LAKERS", G, P, P, G),
};
