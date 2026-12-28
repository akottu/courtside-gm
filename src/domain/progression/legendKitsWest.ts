/**
 * Legends' real jerseys, Western teams (see legendKits and legendKitsEast for the conventions).
 */
import type { JerseyKit } from "./jerseyKits";
import { k, K, SILVER, W, type EraKits } from "./legendKitTools";

// ── Clippers ─────────────────────────────────────────────────────────────
const LR = "#C8102E";
const LB = "#1D428A";

// ── Grizzlies ────────────────────────────────────────────────────────────
const GN = "#12173F";
const GBB = "#5D76A9";
const GGOLD = "#F5B112";

// ── Jazz ─────────────────────────────────────────────────────────────────
const JP = "#4B2C85";
const JGOLD = "#F9A01B";
const JN = "#002B5C";
const JPB = "#8FB4E3";
const JCOPPER = "#A5683C";
const JTEAL = "#00A7B5";
const JG = "#00471B";

// ── Kings ────────────────────────────────────────────────────────────────
const KP = "#5A2D81";
const KBLUE = "#0046AD";

// ── Mavericks ────────────────────────────────────────────────────────────
const MVN = "#002B5E";
const MVB = "#00538C";

// ── Nuggets ──────────────────────────────────────────────────────────────
const NUB = "#0E2240";
const NUY = "#FEC524";
const NUR = "#8B2131";
const NURB = "#1D63B7";
const NUPB = "#7DA9DB";

// ── Hornets (New Orleans) and Pelicans ───────────────────────────────────
const NOT = "#00788C";
const NOP = "#4B2C85";
const NOG = "#E5B325";
const PELN = "#0C2340";
const PELR = "#C8102E";
const PELG = "#85714D";

// ── Rockets ──────────────────────────────────────────────────────────────
const RKR = "#CE1141";
const RKGOLD = "#FDB927";

// ── Spurs ────────────────────────────────────────────────────────────────
const SPS = "#C4CED4";
const FTEAL = "#00B2A9";
const FPINK = "#EF426F";
const FORANGE = "#FF8200";

// ── Suns ─────────────────────────────────────────────────────────────────
const SUP = "#1D1160";
const SUO = "#E56020";
const SUG = "#63727A";

// ── SuperSonics ──────────────────────────────────────────────────────────
const SSG = "#00653A";
const SSY = "#FFC200";
const SSR = "#C8102E";

// ── Thunder ──────────────────────────────────────────────────────────────
const OKB = "#007AC1";
const OKO = "#EF3B24";
const OKN = "#002D62";

// ── Timberwolves ─────────────────────────────────────────────────────────
const TWN = "#0C2340";
const TWB = "#236192";
const TWG = "#78BE20";

// ── Trail Blazers ────────────────────────────────────────────────────────
const TBR = "#E03A3E";

// ── Warriors ─────────────────────────────────────────────────────────────
const GSB = "#1D428A";
const GSG = "#FFC72C";
const GSN = "#002D62";
const GSO = "#F26522";

export const WEST_KITS: Record<string, EraKits> = {
  // Today's City jerseys for teams whose current era has no legend (2025-26).
  "Clippers|Intuit Dome": { teamsCity: k("#F26522", W, "#8FC1E3", "LOS ANGELES", W, K, W, K, "panels", "#8FC1E3") },
  "Jazz|Black and yellow": {
    teamsCity: k("#2B2B2B", "#7FB2E5", SILVER, "UTAH", W, "#7FB2E5", W, "#7FB2E5", "band", "#5C5C5C"),
  },

  // Before 2010: white "CLIPPERS", the blue "LOS ANGELES" alternate in red. 2010: white "CLIPPERS" in blue with red
  // numbers, red "LOS ANGELES", a blue alternate.
  "Clippers|Lob City": {
    home: k(W, LB, LR, "CLIPPERS", LB, LR, LR, LB),
    away: k(LR, LB, W, "LOS ANGELES", W, LB, LB, W),
    alt: k(LB, LR, W, "LOS ANGELES", W, LR, LR, W),
    seasons: [
      {
        to: 2010,
        kits: {
          home: k(W, LR, LB, "CLIPPERS", LR, LB, LR, LB, "panels", LB),
          away: k(LR, LB, W, "CLIPPERS", W, LB, W, LB, "panels", LB),
          alt: k(LB, LR, W, "LOS ANGELES", LR, W, LR, W),
        },
      },
    ],
  },
  // From 2015: white with the black wordmark, red road; Nike made blue the Icon and kept the black Statement.
  "Clippers|Modern": {
    home: k(W, LR, LB, "CLIPPERS", K, LR, LB, LR),
    away: k(LB, LR, W, "CLIPPERS", W, LR, W, LR),
    alt: k(K, LR, LB, "LOS ANGELES", W, LR, W, LR),
    seasons: [{ to: 2017, kits: { away: k(LR, LB, W, "LAC", W, LB, W, LB) } }],
  },

  // 2004-18: navy, Beale Street blue and smoke with gold, the split-letter name; Nike from 2018.
  "Grizzlies|Grit and Grind": {
    home: k(W, GN, GBB, "GRIZZLIES", GN, GBB, GN, GBB, "panels", GBB),
    away: k(GN, GBB, W, "MEMPHIS", W, GBB, W, GBB, "panels", GBB),
    alt: k(GBB, GN, GGOLD, "MEMPHIS", W, GN, W, GN),
  },
  "Grizzlies|Beale Street": {
    home: k(W, GN, GBB, "GRIZZLIES", GN, GBB, GN, GBB),
    away: k(GN, GBB, W, "MEMPHIS", W, GBB, W, GBB),
    alt: k(GBB, GN, GGOLD, "GRIZZLIES", GN, W, GN, W),
    teamsCity: k(W, GBB, GGOLD, "MEMPHIS", GBB, GGOLD, GBB, GGOLD, "panels", GGOLD), // 2025-26
  },

  // New Orleans 1974-79: purple "JAZZ" script on white, white on purple, gold. Utah: the same note, dark green then purple
  // road (gold numbers); 1996-2004 purple, copper and turquoise with the Wasatch Range, a black alternate; 2004-10 navy,
  // powder blue and silver; 2017-22 navy and gold Nike with the red-rock City.
  "Jazz|Music note": {
    home: k(W, JP, JGOLD, "JAZZ", JP, JGOLD, JP, JGOLD),
    away: k(JP, JGOLD, W, "UTAH", W, JGOLD, JGOLD, W),
    alt: k("#00471B", JGOLD, W, "JAZZ", W, JGOLD, JGOLD, W), // the 1980-84 dark green road
    seasons: [
      {
        to: 1979,
        kits: {
          away: k(JP, JGOLD, W, "JAZZ", W, JGOLD, W, JGOLD),
          alt: k(JGOLD, JP, W, "NEW ORLEANS", JP, W, JP, W), // designed
        },
      },
    ],
  },
  "Jazz|Mountain": {
    home: k(W, JP, JTEAL, "JAZZ", JP, JTEAL, JP, JTEAL, "zig", JCOPPER),
    away: k(JP, JCOPPER, JTEAL, "JAZZ", W, JCOPPER, W, JCOPPER, "zig", JCOPPER),
    alt: k(K, JP, JCOPPER, "UTAH", W, JCOPPER, W, JCOPPER, "zig", JP),
  },
  "Jazz|Navy note": {
    home: k(W, JN, SILVER, "JAZZ", JN, SILVER, JN, SILVER),
    away: k(JN, JPB, SILVER, "UTAH", JPB, SILVER, W, JPB),
    alt: k(JPB, JN, SILVER, "JAZZ", JN, W, JN, W),
  },
  "Jazz|Green and gold": {
    home: k(W, JN, JGOLD, "UTAH", JN, JGOLD, JN, JGOLD),
    away: k(JN, JGOLD, W, "UTAH", W, JGOLD, W, JGOLD),
    alt: k(JGOLD, JN, JG, "JAZZ", JN, W, JG, W),
  },

  // Kansas City kept Cincinnati's blue: "KINGS" script at home, "KANSAS CITY" on the road. Sacramento 1994: white and
  // black with purple and silver; the 2002-03 script "KINGS" at home, purple "SACRAMENTO"; purple Nike from 2016.
  "Kings|Kansas City": {
    home: k(W, KBLUE, LR, "KINGS", KBLUE, LR, KBLUE, LR),
    away: k(KBLUE, LR, W, "KANSAS CITY", W, LR, W, LR),
    alt: k(LR, KBLUE, W, "KINGS", W, KBLUE, W, KBLUE), // designed
  },
  "Kings|Greatest Show": {
    home: k(W, KP, K, "KINGS", KP, SILVER, KP, SILVER, "panels", K),
    away: k(K, KP, SILVER, "KINGS", KP, SILVER, KP, SILVER, "panels", KP),
    alt: k(KP, K, SILVER, "SACRAMENTO", W, K, W, K),
    seasons: [
      {
        from: 2003,
        kits: {
          home: k(W, KP, K, "KINGS", KP, K, KP, K),
          away: k(KP, K, SILVER, "SACRAMENTO", W, K, W, K),
          alt: k(K, KP, SILVER, "KINGS", W, KP, W, KP),
        },
      },
    ],
  },
  "Kings|Purple": {
    home: k(W, KP, SILVER, "KINGS", KP, SILVER, KP, SILVER),
    away: k(KP, SILVER, W, "SACRAMENTO", W, SILVER, W, SILVER),
    alt: k(K, KP, SILVER, "KINGS", W, KP, W, KP),
    teamsCity: k(KP, "#B59EDB", W, "SACRAMENTO", W, "#B59EDB", W, "#B59EDB"), // 2025-26
  },

  // 2001-17: midnight and royal blue with silver, "DALLAS" script on both; Nike white, royal, navy.
  "Mavericks|Dirk": {
    home: k(W, MVN, SILVER, "DALLAS", MVN, SILVER, MVB, SILVER),
    away: k(MVB, SILVER, W, "DALLAS", W, SILVER, W, SILVER),
    alt: k(MVN, SILVER, MVB, "MAVS", W, SILVER, W, SILVER),
  },
  "Mavericks|Luka": {
    home: k(W, MVB, SILVER, "DALLAS", MVB, SILVER, MVB, SILVER),
    away: k(MVB, SILVER, W, "DALLAS", W, SILVER, W, SILVER),
    alt: k(MVN, SILVER, MVB, "MAVS", W, SILVER, W, SILVER),
    teamsCity: k(K, SILVER, MVB, "DALLAS", SILVER, MVB, SILVER, MVB), // 2025-26
  },

  // 1977-82: white with a royal "Nuggets" script trimmed gold, royal "DENVER". 1981-93 the rainbow skyline (gold on
  // white, then royal). 2003-18 powder blue and gold. Nike: flatirons red, sunshine yellow and midnight blue.
  "Nuggets|Miner": {
    home: k(W, NURB, NUY, "NUGGETS", NURB, NUY, NURB, NUY),
    away: k(NURB, NUY, W, "DENVER", W, NUY, W, NUY),
    alt: k(NUY, NURB, W, "NUGGETS", NURB, W, NURB, W), // designed
  },
  "Nuggets|Rainbow skyline": {
    home: k(W, NURB, NUY, "NUGGETS", NUY, NURB, NUY, NURB, "band", NUY),
    away: k(NURB, NUY, W, "DENVER", NUY, W, NUY, W, "band", NUY),
    alt: k(K, NUY, NURB, "DENVER", W, NURB, W, NURB, "band", NUY), // designed
  },
  "Nuggets|Powder blue": {
    home: k(W, NUPB, NUY, "NUGGETS", NUPB, NURB, NUPB, NURB),
    away: k(NUPB, NUY, NURB, "DENVER", W, NURB, W, NURB),
    alt: k(NUY, NURB, NUPB, "DENVER", NURB, W, NURB, W),
  },
  "Nuggets|Mile High": {
    home: k(W, NUB, NUR, "NUGGETS", NUR, NUY, NUB, NUY),
    away: k(NUB, NUY, NUR, "DENVER", NUY, NUR, W, NUR),
    alt: k("#418FDE", NUY, W, "MILE HIGH CITY", W, NUB, NUY, NUB),
    teamsCity: k(K, NUY, NURB, "DENVER", W, NURB, NUY, NURB, "band", NUY), // 2025-26: the rainbow skyline on black
  },

  // New Orleans 2002-13: teal and white with purple and gold, the city name on all three; gold the road from 2006.
  "Hornets|New Orleans": {
    home: k(W, NOT, NOP, "NEW ORLEANS", NOT, NOP, NOT, NOP),
    away: k(NOT, NOP, W, "NEW ORLEANS", W, NOP, W, NOP),
    alt: k(NOG, NOT, NOP, "NEW ORLEANS", NOT, NOP, NOT, NOP),
    seasons: [
      {
        from: 2006,
        kits: {
          away: k(NOG, NOT, NOP, "NEW ORLEANS", NOT, NOP, NOT, NOP),
          alt: k(NOT, NOP, NOG, "NEW ORLEANS", W, NOP, W, NOP, "pins", W),
        },
      },
    ],
  },
  "Pelicans|Pelicans": {
    home: k(W, PELN, PELG, "NEW ORLEANS", PELN, PELG, PELN, PELG),
    away: k(PELN, PELG, W, "NEW ORLEANS", W, PELG, W, PELG),
    alt: k(PELR, PELN, PELG, "PELICANS", W, PELN, W, PELN),
    teamsCity: k(K, "#C4D600", PELN, "NEW ORLEANS", "#C4D600", K, "#C4D600", K), // 2025-26: 2022-23's neon green
  },

  // San Diego (green and gold); Houston 1976-95 Cooper Black "ROCKETS", red on white, white on red; 2003-19 red with
  // silver and black; Nike white, red, black.
  "Rockets|Clutch City": {
    home: k(W, RKR, RKGOLD, "ROCKETS", RKR, RKGOLD, RKR, RKGOLD),
    away: k(RKR, RKGOLD, W, "ROCKETS", W, RKGOLD, W, RKGOLD),
    alt: k(RKGOLD, RKR, W, "HOUSTON", RKR, W, RKR, W), // designed
    seasons: [
      {
        to: 1971,
        kits: {
          home: k(W, "#00843D", RKGOLD, "ROCKETS", "#00843D", RKGOLD, "#00843D", RKGOLD),
          away: k("#00843D", RKGOLD, W, "SAN DIEGO", RKGOLD, W, RKGOLD, W),
          alt: k(RKGOLD, "#00843D", W, "ROCKETS", "#00843D", W, "#00843D", W), // designed
        },
      },
    ],
  },
  "Rockets|Modern": {
    home: k(W, RKR, K, "ROCKETS", RKR, K, RKR, K),
    away: k(RKR, K, W, "ROCKETS", W, K, W, K),
    alt: k(K, RKR, SILVER, "HOUSTON", RKR, W, RKR, W),
    teamsCity: k(W, RKR, "#002D62", "H-TOWN", RKR, "#002D62", RKR, "#002D62"), // 2025-26: H-Town
    seasons: [
      {
        to: 2015,
        kits: {
          home: k(W, RKR, SILVER, "ROCKETS", RKR, K, RKR, K, "panels", SILVER),
          away: k(RKR, SILVER, K, "ROCKETS", W, K, W, K, "panels", SILVER),
          alt: k(K, RKR, SILVER, "HOUSTON", RKR, W, RKR, W), // designed
        },
      },
    ],
  },

  // Silver and black from the ABA: white "SPURS", black "SAN ANTONIO"; the same through the Fiesta years; the silver
  // alternate from 2012-13; Nike white, black, silver. The 2025-26 City is the Fiesta black.
  "Spurs|Iceman": {
    home: k(W, K, SPS, "SPURS", K, SPS, K, SPS),
    away: k(K, SPS, W, "SAN ANTONIO", W, SPS, W, SPS),
    alt: k(SPS, K, W, "SPURS", K, W, K, W), // designed
  },
  "Spurs|Fiesta": {
    home: k(W, K, SPS, "SPURS", K, SPS, K, SPS),
    away: k(K, SPS, W, "SAN ANTONIO", W, SPS, W, SPS),
    alt: k(K, FTEAL, FPINK, "SPURS", W, FTEAL, W, FPINK, "panels", FTEAL), // designed
  },
  "Spurs|Big Fundamental": {
    home: k(W, K, SPS, "SPURS", K, SPS, K, SPS),
    away: k(K, SPS, W, "SAN ANTONIO", W, SPS, W, SPS),
    alt: k(SPS, K, W, "SAN ANTONIO", K, W, K, W),
    teamsCity: k(K, FTEAL, FPINK, "SAN ANTONIO", W, FTEAL, W, FORANGE, "panels", FTEAL),
    seasons: [
      { to: 2012, kits: { alt: k(SPS, K, W, "SPURS", K, W, K, W) } }, // designed before 2012-13
    ],
  },

  // 1968-92: purple and orange, "SUNS" orange at home, "PHOENIX" on purple; 1992-2000 the streaking sun, black
  // alternate; 2000-13 "SUNS" purple trimmed orange, "PHOENIX" on purple, orange "PHX"; Nike from 2017; the sun back
  // in 2023-24.
  "Suns|Classic": {
    home: k(W, SUO, SUP, "SUNS", SUO, SUP, SUO, SUP),
    away: k(SUP, SUO, W, "PHOENIX", SUO, W, SUO, W),
    alt: k(SUO, SUP, W, "SUNS", SUP, W, SUP, W), // designed
  },
  "Suns|Sunburst": {
    home: k(W, SUP, SUO, "SUNS", SUP, SUO, SUP, SUO, "flames", SUO),
    away: k(SUP, SUO, W, "SUNS", W, SUO, W, SUO, "flames", SUO),
    alt: k(K, SUO, SUP, "SUNS", W, SUO, W, SUO, "flames", SUO),
  },
  "Suns|Seven seconds": {
    home: k(W, SUP, SUO, "SUNS", SUP, SUO, SUP, SUO, "panels", SUP),
    away: k(SUP, SUO, SUG, "PHOENIX", W, SUO, W, SUO, "panels", SUG),
    alt: k(SUO, SUP, W, "PHX", SUP, W, SUP, W),
  },
  "Suns|Modern": {
    home: k(W, SUO, SUP, "SUNS", SUO, SUP, SUP, SUO),
    away: k(SUP, SUO, SUG, "PHOENIX", SUG, SUP, SUO, SUP),
    alt: k(K, SUO, SUG, "PHX", SUG, K, SUO, K),
    seasons: [{ from: 2020, to: 2021, kits: { alt: k(SUO, SUP, K, "PHX", SUP, W, SUP, W) } }],
  },
  "Suns|Sunburst returns": {
    home: k(W, SUP, SUO, "SUNS", SUP, SUO, SUP, SUO, "flames", SUO),
    away: k(SUP, SUO, W, "SUNS", W, SUO, W, SUO, "flames", SUO),
    alt: k(K, SUO, SUP, "PHOENIX", W, SUP, W, SUO, "flames", SUO),
    teamsCity: k(K, SUO, "#F9A01B", "THE VALLEY", W, SUO, W, SUO, "band", SUO), // 2025-26
    seasons: [{ to: 2025, kits: { alt: k(K, SUO, SUG, "PHX", SUG, K, SUO, K) } }],
  },

  // Green and gold: "SONICS" on white, "SEATTLE" on green; 1995-2001 green, red-orange and the Space Needle; 2001-08
  // green and gold again.
  "SuperSonics|Classic": {
    home: k(W, SSG, SSY, "SONICS", SSG, SSY, SSG, SSY),
    away: k(SSG, SSY, W, "SEATTLE", SSY, W, SSY, W),
    alt: k(SSY, SSG, W, "SONICS", SSG, W, SSG, W), // designed
  },
  "SuperSonics|Space Needle": {
    home: k(W, SSG, SSR, "SONICS", SSG, SSR, SSG, SSR, "panels", SSR),
    away: k(SSG, SSR, W, "SONICS", W, SSR, W, SSR, "panels", SSR),
    alt: k(SSR, SSG, W, "SEATTLE", W, SSG, W, SSG), // designed
  },
  "SuperSonics|Last years": {
    home: k(W, SSG, SSY, "SONICS", SSG, SSY, SSG, SSY),
    away: k(SSG, SSY, W, "SEATTLE", W, SSY, W, SSY),
    alt: k(SSY, SSG, W, "SEATTLE", SSG, W, SSG, W),
  },

  // Thunder blue, sunset and navy: white "THUNDER", blue "OKLAHOMA CITY"; the navy alternate (2012), the sunset
  // "OKC" (2015); Nike's navy Statement with sunset "OKC". The 2025-26 City is 2018-19's in navy.
  "Thunder|Thunder": {
    home: k(W, OKB, OKO, "THUNDER", OKB, OKO, OKB, OKO),
    away: k(OKB, OKO, W, "OKLAHOMA CITY", W, OKO, W, OKO),
    alt: k(OKN, OKO, OKB, "OKC", OKO, OKN, OKO, OKN),
    teamsCity: k(OKN, OKO, SILVER, "OKC", W, OKO, W, OKO, "panels", OKO),
    seasons: [
      { to: 2014, kits: { alt: k(OKN, OKB, W, "THUNDER", W, OKB, W, OKB) } },
      { from: 2015, to: 2017, kits: { alt: k(OKO, OKN, W, "OKC", OKN, W, OKN, W) } },
    ],
  },

  // 1996-2008: darker blue with black and the treeline, a black alternate. 2008-17: "WOLVES" at home, "MINNESOTA" on
  // the road, a black alternate. Nike: navy "WOLVES", neon green Statement.
  "Timberwolves|Treeline": {
    home: k(W, TWB, K, "TIMBERWOLVES", TWB, K, TWB, K, "zig", TWG),
    away: k(TWB, K, W, "TIMBERWOLVES", W, K, W, K, "zig", TWG),
    alt: k(K, TWB, TWG, "TIMBERWOLVES", W, TWB, W, TWB, "zig", TWG),
  },
  "Timberwolves|Blue": {
    home: k(W, TWB, TWG, "WOLVES", TWB, TWG, TWB, TWG, "panels", TWG),
    away: k(TWB, TWG, W, "MINNESOTA", W, TWG, W, TWG, "panels", TWG),
    alt: k(K, TWB, TWG, "MINNESOTA", W, TWB, W, TWB),
  },
  "Timberwolves|Modern": {
    home: k(W, TWN, TWB, "WOLVES", TWN, TWB, TWN, TWB),
    away: k(TWN, TWB, W, "WOLVES", W, TWB, W, TWB),
    alt: k(TWG, TWN, W, "WOLVES", TWN, W, W, TWN),
    teamsCity: k(K, "#9D7CCC", W, "MINNESOTA", "#9D7CCC", W, "#9D7CCC", W, "halftone", "#9D7CCC"), // 2025-26: Purple Rain
  },

  // 1975-77 the name down the right side; from 1977 the sash, black road 1977-79 and 1985-91, red 1979-85; 1991-92
  // uppercase with red drop shadows; 2002-03 silver accents and a red alternate; Nike straight lettering.
  "Trail Blazers|Rip City": {
    home: k(W, K, TBR, "BLAZERS", K, TBR, K, TBR, "sash", TBR),
    away: k(K, TBR, W, "PORTLAND", W, TBR, W, TBR, "sash", TBR),
    alt: k(TBR, K, W, "BLAZERS", W, K, W, K, "sash", K),
    seasons: [
      {
        to: 1977,
        kits: {
          home: k(W, TBR, K, "BLAZERS", TBR, K, TBR, K),
          away: k(TBR, K, W, "PORTLAND", W, K, W, K),
          alt: k(K, TBR, W, "BLAZERS", W, TBR, W, TBR), // designed
        },
      },
    ],
  },
  "Trail Blazers|Modern": {
    home: k(W, K, TBR, "BLAZERS", K, TBR, K, TBR, "sash", TBR),
    away: k(K, TBR, SILVER, "PORTLAND", W, TBR, W, TBR, "sash", TBR),
    alt: k(TBR, K, SILVER, "BLAZERS", W, K, W, K, "sash", K),
    teamsCity: k(K, "#00A9B7", W, "RIP CITY", W, "#00A9B7", W, "#00A9B7"), // 2025-26: 2022-23's black with teal
  },

  // San Francisco: white "WARRIORS", "SAN FRANCISCO" on blue. Golden State 1971-88: gold and blue, Western lettering;
  // 1988 on the diagonal "WARRIORS". 1997-2010 navy, gold and orange lightning; 2004-05 orange alternate. From 2010
  // royal and gold "The City" set, sleeved gold (2013) and slate (2014-19) alternates; Nike black Statement from 2024.
  "Warriors|The City": {
    home: k(W, GSB, GSG, "WARRIORS", GSB, GSG, GSB, GSG),
    away: k(GSB, GSG, W, "SAN FRANCISCO", GSG, W, GSG, W),
    alt: k(GSG, GSB, W, "THE CITY", GSB, W, GSB, W),
  },
  "Warriors|Golden State": {
    home: k(W, GSB, GSG, "WARRIORS", GSB, GSG, GSB, GSG),
    away: k(GSB, GSG, W, "WARRIORS", GSG, W, GSG, W),
    alt: k(GSG, GSB, W, "GOLDEN STATE", GSB, W, GSB, W), // designed
    seasons: [
      {
        to: 1986,
        kits: {
          home: k(GSG, GSB, W, "GOLDEN STATE", GSB, W, GSB, W),
          away: k(GSB, GSG, W, "GOLDEN STATE", GSG, W, GSG, W),
          alt: k(W, GSB, GSG, "WARRIORS", GSB, GSG, GSB, GSG), // designed
        },
      },
    ],
  },
  "Warriors|Thunder": {
    home: k(W, GSN, GSO, "WARRIORS", GSN, GSO, GSN, GSO, "panels", GSO),
    away: k(GSN, GSO, GSG, "GOLDEN STATE", GSG, GSO, GSG, GSO, "panels", GSO),
    alt: k(GSO, GSN, W, "WARRIORS", GSN, W, GSN, W, "panels", GSN),
  },
  "Warriors|Dubs": {
    home: k(W, GSB, GSG, "WARRIORS", GSB, GSG, GSB, GSG),
    away: k(GSB, GSG, W, "GOLDEN STATE", GSG, W, GSG, W),
    alt: k(K, GSG, GSB, "GOLDEN STATE", GSG, K, GSG, K),
    teamsCity: k("#F1E4C9", "#6B4A2B", GSB, "THE TOWN", "#6B4A2B", "#F1E4C9", "#6B4A2B", "#F1E4C9"), // 2025-26
    seasons: [
      { to: 2014, kits: { alt: k(GSG, GSB, W, "WARRIORS", GSB, W, GSB, W) } },
      { from: 2015, to: 2019, kits: { alt: k("#4D5560", GSG, W, "THE TOWN", W, GSG, W, GSG) } },
      { from: 2020, to: 2022, kits: { alt: k(GSG, GSB, W, "THE BAY", GSB, W, GSB, W) } },
      { from: 2023, to: 2024, kits: { alt: k(GSN, GSG, W, "GOLDEN STATE", W, GSG, W, GSG) } },
    ],
  },
};

/** Western legends' own seasons' City jerseys (2017-18 on), by locker key. */
export const WEST_CITY: Record<string, JerseyKit> = {
  // Clippers 2019-20: white, black Old English "LOS ANGELES" (Leonard).
  "42-clippers-2": k(W, K, LR, "LOS ANGELES", K, W, K, W),
  // Grizzlies 2021-22: midnight, a mix of Vancouver, Grit and Grind and today (Morant).
  "164": k("#0B1B2C", GBB, "#00B2A9", "MEMPHIS", GBB, "#00B2A9", W, GBB, "panels", "#00B2A9"),
  // Jazz 2020-21: the red-rock gradient (Gobert).
  "175": k("#B0472A", K, JGOLD, "UTAH", W, K, W, K, "band", JGOLD),
  // Kings 2022-23: gray with purple, for "Here We Stay" (Sabonis).
  "109-kings-10": k("#8A8D8F", KP, W, "SACRAMENTO", KP, W, KP, W),
  // Mavericks 2023-24: black, Western letters in silver trimmed blue (Doncic).
  "43": k(K, SILVER, MVB, "DALLAS", SILVER, MVB, SILVER, MVB),
  // Nuggets 2022-23: white, navy letters trimmed gold and red, royal gradient stripes (Jokic).
  "8": k(W, NUB, NUY, "DENVER", NUB, NUY, NUB, NUR, "panels", NURB),
  // Pelicans 2017-18: Mardi Gras purple, green and gold on navy (Davis).
  "47-pelicans-23": k(PELN, NOG, "#00843D", "NEW ORLEANS", NOG, NOP, NOG, NOP, "panels", NOP),
  // Rockets: 2017-18 red with Chinese lettering (Paul); 2018-19 deeper red with old gold (Harden).
  "27-rockets-3": k(RKR, K, W, "火箭", W, K, W, K),
  "26": k("#A6192E", RKGOLD, W, "火箭", RKGOLD, K, RKGOLD, K),
  // Spurs 2025-26: the Fiesta black with teal, pink and orange (Wembanyama).
  "162": k(K, FTEAL, FPINK, "SAN ANTONIO", W, FTEAL, W, FORANGE, "panels", FTEAL),
  // Suns: 2020-21 "The Valley" black with the pixel sunset (Paul); 2022-23 turquoise, black letters trimmed red
  // (Booker); 2023-24 "El Valle" gray with sunrise numbers (Durant).
  "27-suns-3": k(K, SUO, "#F9A01B", "THE VALLEY", W, SUO, W, SUO, "band", SUO),
  "165": k("#40B5AD", K, SSR, "PHOENIX", K, SSR, K, SSR, "zig", SSR),
  "16-suns-35": k("#9EA2A2", SUP, SUO, "EL VALLE", SUP, SUO, SUO, SUP, "panels", SUP),
  // Thunder: 2018-19 turquoise, white with navy and sunset (George); 2024-25 black, gold "OKLAHOMA" (SGA, Williams).
  "68-thunder-13": k("#2AA5A9", OKN, OKO, "OKC", W, OKN, W, OKN, "panels", OKO),
  "44": k(K, "#C99A2E", OKB, "OKLAHOMA", "#C99A2E", K, "#C99A2E", K, "panels", OKB),
  "302": k(K, "#C99A2E", OKB, "OKLAHOMA", "#C99A2E", K, "#C99A2E", K, "panels", OKB),
  // Timberwolves: 2017-18 gray, white letters (Butler); 2024-25 white with ice blue and black (Edwards).
  "174-timberwolves-23": k("#8A8D8F", W, TWN, "MINNESOTA", W, TWN, W, TWN),
  "163": k(W, K, "#A9D3EA", "MINNESOTA", K, "#A9D3EA", K, "#A9D3EA", "halftone", "#A9D3EA"),
  // Trail Blazers 2020-21: brown woodgrain, the White Stag "OREGON" (Lillard).
  "49": k("#6B4A2B", K, TBR, "OREGON", W, K, W, K, "zig", TBR),
  // Warriors 2017-18: gold, "THE BAY" on blue (Durant).
  "16-warriors-35": k(GSG, GSB, W, "THE BAY", GSB, W, GSB, W),
};
