/**
 * Legends' real jerseys, Eastern teams (see legendKits). Researched from each team's uniform history: home, road and
 * alternate by era (season ranges where a team's kits changed inside one era), City jerseys by season from 2017-18.
 * "designed" marks a look made in the era's style where the real one didn't exist (an alternate before teams had
 * them).
 */
import type { JerseyKit } from "./jerseyKits";
import { k, K, SILVER, W, type EraKits } from "./legendKitTools";

// ── Celtics ──────────────────────────────────────────────────────────────
const CG = "#007A33";
const CGOLD = "#BA9653";
const CDG = "#0B4B2C";

// ── 76ers ────────────────────────────────────────────────────────────────
const SB = "#006BB6";
const SR = "#ED174C";
const SN = "#002B5C";
const SGOLD = "#C9A043";

// ── Bucks ────────────────────────────────────────────────────────────────
const BG = "#00471B";
const BR = "#C8102E";
const BCR = "#EEE1C6";
const BPU = "#5A2D81";
const BLB = "#0077C0";

// ── Bulls ────────────────────────────────────────────────────────────────
const BULL = "#CE1141";

// ── Cavaliers ────────────────────────────────────────────────────────────
const CAVW = "#860038";
const CAVG = "#FDBB30";
const CAVB = "#00468B";
const CAVO = "#F26522";

// ── Hawks ────────────────────────────────────────────────────────────────
const HR = "#C8102E";
const HY = "#FDB927";

// ── Heat ─────────────────────────────────────────────────────────────────
const HEAT = "#98002E";
const HO = "#F9A01B";
const VPINK = "#F49AC1";
const VBLUE = "#41B6E6";

// ── Knicks ───────────────────────────────────────────────────────────────
const NB = "#006BB6";
const NO = "#F58426";

// ── Magic ────────────────────────────────────────────────────────────────
const MB = "#0077C0";

// ── Nets ─────────────────────────────────────────────────────────────────
const NN = "#002A60";
const NR = "#CD1041";

// ── Pacers ───────────────────────────────────────────────────────────────
const PN = "#002D62";
const PY = "#FDBB30";
const PLB = "#7FC4E8";

// ── Pistons ──────────────────────────────────────────────────────────────
const DB = "#1D42BA";
const DR = "#C8102E";
const DTEAL = "#00787D";
const DMAROON = "#7A1F3D";

// ── Raptors ──────────────────────────────────────────────────────────────
const RR = "#CE1141";
const RPU = "#5B2B82";
const RGOLD = "#B4975A";

// ── Hornets (Charlotte) ──────────────────────────────────────────────────
const CHT = "#00788C";
const CHP = "#4B2C85";

// ── Wizards (Bronze era) ─────────────────────────────────────────────────
const WZB = "#002B5C";
const WZBRONZE = "#A5835A";

export const EAST_KITS: Record<string, EraKits> = {
  // Today's City jerseys for teams whose current era has no legend (2025-26).
  "Hawks|Legacy": { teamsCity: k("#F5A1C4", HR, "#4A7A46", "ATLANTA", HR, W, HR, W, "panels", "#4A7A46") }, // Peachtree
  "Hornets|Buzz City": { teamsCity: k("#F9D71C", CHP, CHT, "CHARLOTTE", CHP, W, CHP, W, "panels", CHT) },
  "Magic|Modern": { teamsCity: k("#9EA2A2", MB, K, "ORLANDO", W, MB, W, MB, "pins", MB) },
  "Wizards|Red, white and blue": {
    teamsCity: k("#C9A043", K, W, "WASHINGTON", W, K, W, K, "panels", K),
  },

  // White "CELTICS" at home, green on the road ("BOSTON" until 1965, "CELTICS" from 1965); the black Statement under
  // Nike; the 2025-26 City is white with a gold block "BOSTON" trimmed black.
  "Celtics|Celtics": {
    home: k(W, CG, CG, "CELTICS", CG, W, CG, W),
    away: k(CG, W, W, "CELTICS", W, CG, W, CG),
    alt: k(K, CG, W, "CELTICS", CG, W, CG, W),
    teamsCity: k(W, CGOLD, K, "BOSTON", CGOLD, K, CGOLD, K, "panels", CGOLD),
    seasons: [
      {
        to: 1965,
        kits: {
          away: k(CG, W, W, "BOSTON", W, CG, W, CG),
          alt: k(W, CG, CG, "BOSTON", CG, W, CG, W), // designed
          city: k(CG, W, K, "BOSTON", W, K, W, K, "pins", W), // designed
        },
      },
      {
        from: 1966,
        to: 2005,
        kits: {
          alt: k(CG, W, K, "BOSTON", W, K, W, K), // designed
          city: k(K, CG, W, "BOSTON", CG, W, CG, W, "pins", CG), // designed
        },
      },
      // 2005-06 to 2016-17: the green "BOSTON" alternate with black letters and panels; St. Patrick's Day green with gold.
      {
        from: 2006,
        to: 2017,
        kits: {
          alt: k(CG, K, W, "BOSTON", K, W, K, W, "panels", K),
          city: k(CG, CGOLD, W, "CELTICS", W, CGOLD, W, CGOLD, "panels", CGOLD),
        },
      },
    ],
  },

  // Through 1970-71 "PHILA" (red on white, white on red from 1968); 1971-77 Art Deco "SIXERS" (blue road); 1978 on red
  // and white "SIXERS" with blue; 1997-2009 black, gold and red; 2015 on "PHILA" with red drop shadows, red Statement.
  "76ers|Classic": {
    home: k(W, SR, SB, "SIXERS", SR, SB, SR, SB),
    away: k(SR, SB, W, "SIXERS", W, SB, W, SB),
    alt: k(SB, SR, W, "PHILA", W, SR, W, SR), // designed
    seasons: [
      {
        to: 1971,
        kits: {
          home: k(W, SR, SB, "PHILA", SR, SB, SR, SB),
          away: k(SR, SB, W, "PHILA", W, SB, W, SB),
          alt: k(SB, SR, W, "PHILA", SR, W, SR, W), // the blue 1960s road
        },
      },
      {
        from: 1972,
        to: 1977,
        kits: {
          home: k(W, SR, SB, "SIXERS", SR, SB, SR, SB),
          away: k(SB, SR, W, "SIXERS", W, SR, W, SR),
          alt: k(SR, SB, W, "PHILA", W, SB, W, SB), // designed
        },
      },
    ],
  },
  "76ers|Answer era": {
    home: k(W, K, SR, "SIXERS", K, SR, K, SR, "panels", SGOLD),
    away: k(K, SGOLD, SR, "SIXERS", W, SR, W, SR, "panels", SGOLD),
    alt: k(SB, SR, W, "SIXERS", W, SR, W, SR), // the 2000 blue alternate
  },
  "76ers|Modern": {
    home: k(W, SB, SR, "PHILA", SB, SR, SB, SR),
    away: k(SB, SR, W, "PHILA", W, SR, W, SR),
    alt: k(SR, SB, W, "SIXERS", W, SB, W, SB),
    teamsCity: k(SN, SR, W, "PHILADELPHIA", W, SR, W, SR), // 2025-26: the Liberty Bell design in navy
  },

  // 1968-71 green serif; from 1971-72 red block "BUCKS" at home, "MILWAUKEE" on green; the Irish Rainbow side stripes
  // from 1977-78.
  "Bucks|Classic": {
    home: k(W, BG, BR, "BUCKS", BR, BG, BR, BG, "panels", BG),
    away: k(BG, BR, W, "MILWAUKEE", W, BR, W, BR, "panels", W),
    alt: k(BR, BG, W, "MILWAUKEE", W, BG, W, BG), // the red 1975-77 road
    seasons: [
      {
        to: 1971,
        kits: {
          home: k(W, BG, BR, "BUCKS", BG, BR, BG, BR),
          away: k(BG, BR, W, "MILWAUKEE", W, BR, W, BR),
          alt: k(BR, BG, W, "BUCKS", W, BG, W, BG), // designed
        },
      },
    ],
  },
  "Bucks|Purple": {
    home: k(W, BPU, BG, "BUCKS", BG, SILVER, BG, SILVER, "panels", BPU),
    away: k(BPU, BG, SILVER, "BUCKS", SILVER, BG, SILVER, BG, "panels", BG),
    alt: k(BG, BPU, SILVER, "BUCKS", W, BPU, W, BPU), // the 1995-99 green script alternate
  },
  "Bucks|Cream City": {
    home: k(W, BG, BCR, "BUCKS", BG, BCR, BG, BCR, "panels", BCR),
    away: k(BG, BCR, W, "MILWAUKEE", BCR, BG, BCR, BG, "panels", BCR),
    alt: k(K, BG, BCR, "MILWAUKEE", BCR, BG, BCR, BG),
    teamsCity: k(BCR, BG, BLB, "CREAM CITY", BG, BCR, BG, BCR, "panels", BLB), // 2025-26: back to 2019-20
  },

  // Red "BULLS" with black at home (white), white on red on the road, black lettering; the black pinstripe alternate
  // 1995-97, black from 1997.
  "Bulls|Bulls": {
    home: k(W, BULL, K, "BULLS", BULL, K, BULL, K),
    away: k(BULL, K, W, "CHICAGO", W, K, W, K),
    alt: k(K, BULL, W, "CHICAGO", BULL, W, BULL, W),
    teamsCity: k(K, PLB, BULL, "CHICAGO", PLB, BULL, PLB, BULL), // 2025-26: 2019-20's design on black
    seasons: [
      // 1973-85: script "Chicago" in black on red, a radially arched "Bulls" at home.
      {
        to: 1985,
        kits: {
          away: k(BULL, K, W, "CHICAGO", K, W, K, W),
          alt: k(K, BULL, W, "BULLS", BULL, W, BULL, W), // designed
          city: k(W, BULL, K, "CHI-TOWN", K, BULL, K, BULL, "pins", BULL), // designed
        },
      },
      // 1985-2006: the classic set; the black pinstripe alternate (1995-97) and plain black after it.
      {
        from: 1986,
        to: 2006,
        kits: {
          alt: k(K, BULL, W, "CHICAGO", BULL, W, BULL, W, "pins", BULL),
          city: k(W, BULL, K, "CHICAGO", K, BULL, K, BULL, "pins", BULL), // designed
        },
      },
      // 2006-2017: the black alternate with a red diamond; St. Patrick's Day green.
      {
        from: 2007,
        to: 2017,
        kits: {
          alt: k(K, BULL, W, "CHICAGO", BULL, W, BULL, W),
          city: k("#00843D", W, K, "BULLS", W, K, W, K),
        },
      },
    ],
  },

  "Cavaliers|Blue and orange": {
    home: k(W, CAVB, CAVO, "CAVALIERS", CAVB, CAVO, CAVB, CAVO),
    away: k(CAVB, CAVO, W, "CLEVELAND", W, CAVO, W, CAVO),
    alt: k(CAVO, CAVB, W, "CAVS", CAVB, W, CAVB, W), // designed
  },
  "Cavaliers|Splash": {
    home: k(W, "#0A2240", CAVO, "CAVS", "#0A2240", CAVO, "#0A2240", CAVO, "halftone", "#00A3E0"),
    away: k("#0A2240", CAVO, "#00A3E0", "CAVS", W, CAVO, W, CAVO, "halftone", "#00A3E0"),
    alt: k(K, CAVO, "#00A3E0", "CLEVELAND", W, CAVO, W, CAVO), // designed
  },
  "Cavaliers|Wine and gold": {
    home: k(W, CAVW, CAVG, "CAVALIERS", CAVW, CAVG, CAVW, CAVG),
    away: k(CAVW, CAVG, W, "CLEVELAND", CAVG, CAVW, CAVG, CAVW),
    alt: k(CAVG, CAVW, W, "CAVS", CAVW, W, CAVW, W),
  },
  // Nike from 2022-23: white with the gold-trimmed wine letters, wine "CLEVELAND" in gold, black Statement; the 2025-26
  // City recolors 2022-23's in orange with white letters and yellow.
  "Cavaliers|Let 'Em Know": {
    home: k(W, CAVW, CAVG, "CAVALIERS", CAVW, CAVG, CAVW, CAVG),
    away: k(CAVW, CAVG, W, "CLEVELAND", CAVG, CAVW, CAVG, CAVW),
    alt: k(K, CAVW, CAVG, "CAVS", CAVW, CAVG, CAVG, CAVW),
    teamsCity: k(CAVO, W, CAVG, "CLEVELAND", W, CAVG, W, CAVG, "panels", CAVG),
  },

  // The Hawks of the Highlight Film: red at home with yellow, the Pac-Man logo era; the 1990s hawk wings in red, black
  // and gold; the 2015 volt-and-torch set.
  "Hawks|Human Highlight Film": {
    home: k(W, HR, HY, "HAWKS", HR, HY, HR, HY),
    away: k(HR, HY, W, "ATLANTA", W, HY, W, HY),
    alt: k(HY, HR, W, "HAWKS", HR, W, HR, W), // designed
  },
  "Hawks|Hawk wings": {
    home: k(W, HR, K, "HAWKS", HR, K, HR, K, "panels", HY),
    away: k(HR, K, HY, "ATLANTA", W, K, W, K, "panels", HY),
    alt: k(K, HR, HY, "ATLANTA", HR, W, HR, W),
  },
  "Hawks|Torch": {
    home: k(W, HR, "#C4D600", "HAWKS", HR, "#C4D600", HR, "#C4D600", "panels", "#C4D600"),
    away: k(HR, "#C4D600", W, "ATLANTA", W, "#C4D600", W, "#C4D600", "panels", "#C4D600"),
    alt: k("#C4D600", HR, K, "ATLANTA", K, HR, K, HR),
  },

  // The original set (1988-99): white "HEAT", black "MIAMI" on the road, the red alternate; from 1999-2000 yellow trim,
  // block numbers, the red "MIAMI" alternate trimmed black.
  "Heat|Original": {
    home: k(W, HEAT, HO, "HEAT", HEAT, K, K, HEAT),
    away: k(K, HEAT, HO, "MIAMI", W, HEAT, W, HEAT),
    alt: k(HEAT, K, HO, "HEAT", W, K, W, K),
  },
  "Heat|Heat culture": {
    home: k(W, HEAT, K, "HEAT", HEAT, K, K, HEAT, "panels", HO),
    away: k(K, HEAT, HO, "MIAMI", W, HEAT, W, HEAT, "panels", HEAT),
    alt: k(HEAT, K, HO, "MIAMI", W, K, W, K),
  },
  "Heat|Modern": {
    home: k(W, HEAT, K, "HEAT", HEAT, K, K, HEAT),
    away: k(K, HEAT, HO, "MIAMI", W, HEAT, W, HEAT),
    alt: k(HEAT, K, HO, "HEAT", W, K, W, K),
    teamsCity: k(K, VPINK, VBLUE, "MIAMI", VPINK, VBLUE, VBLUE, VPINK), // 2025-26: the black Vice
  },

  // Charlotte's original teal pinstripes (1988-97), then the 1997-2002 set.
  "Hornets|Charlotte": {
    home: k(W, CHT, CHP, "HORNETS", CHT, CHP, CHT, CHP, "pins", CHT),
    away: k(CHT, CHP, W, "CHARLOTTE", W, CHP, W, CHP, "pins", W),
    alt: k(CHP, CHT, W, "HORNETS", W, CHT, W, CHT),
  },

  // The championship era: white "KNICKS" in blue trimmed orange, blue "NEW YORK" in orange; 1979-83 navy and crimson;
  // from 2012-13 script "New York", the 2013-14 orange alternate; Nike Statements; the 2025-26 City in white.
  "Knicks|Garden classic": {
    home: k(W, NB, NO, "KNICKS", NB, NO, NB, NO),
    away: k(NB, NO, W, "NEW YORK", NO, W, NO, W),
    alt: k(NO, NB, W, "KNICKS", NB, W, NB, W), // designed
    seasons: [
      {
        from: 1980,
        to: 1983,
        kits: {
          home: k(W, "#002D62", "#A6192E", "KNICKS", "#A6192E", "#002D62", "#A6192E", "#002D62"),
          away: k("#002D62", "#A6192E", W, "NEW YORK", W, "#A6192E", W, "#A6192E"),
        },
      },
      // 1995-97: the blue alternate with black side panels.
      { from: 1996, kits: { alt: k(NB, K, NO, "NEW YORK", W, NO, W, NO, "panels", K) } },
    ],
  },
  "Knicks|Modern": {
    home: k(W, NB, NO, "KNICKS", NB, NO, NB, NO),
    away: k(NB, NO, W, "NEW YORK", W, NO, W, NO),
    alt: k(K, NO, NB, "NEW YORK", NO, NB, NO, NB, "halftone", NO),
    teamsCity: k(W, NB, NO, "NEW YORK", NB, NO, NO, NB),
    seasons: [
      { to: 2017, kits: { alt: k(NO, NB, W, "NEW YORK", NB, W, NB, W) } },
      { from: 2018, to: 2025, kits: { alt: k(NB, NO, W, "NEW YORK", W, NO, W, NO) } },
    ],
  },

  // Orlando's pinstripes (1989-98), the 1999-2003 stars, the 2004-12 set; a 2025-26 rebrand.
  "Magic|Pinstripes": {
    home: k(W, MB, K, "MAGIC", MB, K, MB, K, "pins", MB),
    away: k(K, MB, SILVER, "ORLANDO", W, MB, W, MB, "pins", MB),
    alt: k(MB, K, W, "ORLANDO", W, K, W, K, "pins", W),
  },
  "Magic|Stars": {
    home: k(W, MB, K, "MAGIC", MB, K, MB, K, "stars", MB),
    away: k(MB, K, W, "ORLANDO", W, K, W, K, "stars", W),
    alt: k(K, MB, SILVER, "MAGIC", W, MB, W, MB, "stars", MB),
  },
  "Magic|Superman": {
    home: k(W, MB, K, "MAGIC", MB, K, MB, K, "panels", MB),
    away: k(MB, K, W, "ORLANDO", W, K, W, K, "panels", K),
    alt: k(K, MB, SILVER, "ORLANDO", MB, W, MB, W, "pins", MB),
  },

  // ABA Nets: white with a blue star stripe and red "NETS"; blue "NEW YORK". New Jersey 1997-2012: navy and silver with
  // argyle; the red alternate from 2009. Brooklyn: black and white.
  "Nets|ABA Nets": {
    home: k(W, NR, "#0033A0", "NETS", NR, W, NR, W, "stars", "#0033A0"),
    away: k("#0033A0", NR, W, "NEW YORK", W, NR, W, NR, "stars", NR),
    alt: k(NR, "#0033A0", W, "NETS", W, "#0033A0", W, "#0033A0"), // designed
  },
  "Nets|Kidd era": {
    home: k(W, NN, NR, "NETS", NN, SILVER, NN, SILVER, "panels", NN),
    away: k(NN, SILVER, NR, "NEW JERSEY", SILVER, NR, SILVER, NR, "panels", SILVER),
    alt: k("#4D5156", NR, NN, "NEW JERSEY", W, NR, W, NR),
    seasons: [{ from: 2009, kits: { alt: k(NR, NN, SILVER, "NETS", W, NN, W, NN) } }],
  },
  "Nets|Brooklyn": {
    home: k(W, K, K, "NETS", K, W, K, W),
    away: k(K, W, W, "BROOKLYN", W, K, W, K),
    alt: k(K, SILVER, K, "BROOKLYN", K, SILVER, K, SILVER, "pins", "#3A3D42"),
    teamsCity: k(K, "#E2C044", W, "BROOKLYN", W, "#E2C044", W, "#E2C044", "halftone", "#56565B"), // 2025-26: the Biggie camo
  },

  // 1991-97 Flo-Jo: Helvetica with drop shadows and a tapered right stripe. 1997-2005: block letters, pinstripes,
  // "INDIANA" on all three. 2005-17: thin stripes, "PACERS" at home, the gold alternate. Nike: the full name, yellow
  // Statement; the 2025-26 City is the 2021-22 mixtape in white.
  "Pacers|Pinstripes": {
    home: k(W, PN, PY, "PACERS", PN, PY, PN, PY, "sash", PY),
    away: k(PN, PY, W, "INDIANA", PY, W, PY, W, "sash", PY),
    alt: k(PY, PN, W, "PACERS", PN, W, PN, W), // designed
  },
  "Pacers|Reggie": {
    home: k(W, PN, PY, "INDIANA", PN, PY, PN, PY, "pins", PN),
    away: k(PN, PY, W, "INDIANA", PY, W, PY, W, "pins", PY),
    alt: k(PY, PN, W, "INDIANA", PN, W, PN, W, "pins", PN),
  },
  "Pacers|Modern": {
    home: k(W, PN, PY, "PACERS", PN, PY, PN, PY),
    away: k(PN, PY, W, "PACERS", W, PY, W, PY),
    alt: k(PY, PN, SILVER, "INDIANA", PN, W, PN, W, "pins", SILVER),
    teamsCity: k(W, "#1D428A", PY, "INDIANA", "#1D428A", PY, "#1D428A", PY, "panels", PY),
    seasons: [
      {
        to: 2017,
        kits: {
          away: k(PN, PY, SILVER, "INDIANA", PY, W, PY, W, "panels", SILVER),
          alt: k(PY, PN, SILVER, "INDIANA", PN, W, PN, W),
        },
      },
    ],
  },

  // Bad Boys: red, white and blue (white "PISTONS" in blue trimmed red, blue "DETROIT"); the teal set 1996-2001; red,
  // white and blue again from 2001-02; the 2025-26 City is 2021-22's in black with teal, yellow and maroon.
  "Pistons|Bad Boys": {
    home: k(W, DB, DR, "PISTONS", DB, DR, DB, DR),
    away: k(DB, DR, W, "DETROIT", W, DR, W, DR),
    alt: k(DR, DB, W, "PISTONS", W, DB, W, DB), // designed
  },
  "Pistons|Teal": {
    home: k(W, DTEAL, DMAROON, "PISTONS", DTEAL, K, DTEAL, K, "flames", DMAROON),
    away: k(DTEAL, K, DMAROON, "DETROIT", W, K, W, K, "flames", DMAROON),
    alt: k(K, DTEAL, DMAROON, "PISTONS", DTEAL, W, DTEAL, W, "flames", DMAROON),
  },
  "Pistons|Goin' to work": {
    home: k(W, DB, DR, "PISTONS", DB, DR, DB, DR, "panels", DR),
    away: k(DB, DR, W, "DETROIT", W, DR, W, DR, "panels", DR),
    alt: k(DR, DB, W, "DETROIT", W, DB, W, DB),
  },
  "Pistons|Modern": {
    home: k(W, DB, DR, "PISTONS", DB, DR, DB, DR),
    away: k(DB, DR, W, "DETROIT", W, DR, W, DR),
    alt: k(DR, DB, W, "DETROIT", W, DB, W, DB),
    teamsCity: k(K, DTEAL, "#FDBB30", "DETROIT", W, DTEAL, W, DMAROON, "flames", DTEAL),
  },

  // 1999-2003 the claw set with purple; red, white and black from 2003; black alternates 2008-15.
  "Raptors|Claw": {
    home: k(W, RPU, RR, "RAPTORS", RPU, RR, RPU, RR, "zig", RPU),
    away: k(RPU, K, RR, "TORONTO", W, RR, W, RR, "zig", K),
    alt: k(RR, K, W, "RAPTORS", W, K, W, K),
    seasons: [
      {
        from: 2004,
        kits: {
          home: k(W, RR, K, "RAPTORS", RR, K, RR, K),
          away: k(RR, K, W, "TORONTO", W, K, W, K),
          alt: k(K, RR, SILVER, "RAPTORS", RR, W, RR, W),
        },
      },
    ],
  },
  "Raptors|We the North": {
    home: k(W, RR, K, "RAPTORS", RR, K, RR, K, "panels", K),
    away: k(RR, K, W, "TORONTO", W, K, W, K, "panels", K),
    alt: k(K, RR, SILVER, "TORONTO", RR, W, RR, W, "zig", "#3A3D42"),
    teamsCity: k(K, RR, W, "RAPTORS", W, RR, RR, W), // 2025-26: the dino in red and white on black
  },

  // Washington's blue, black and bronze set (1997-2011).
  "Wizards|Bronze": {
    home: k(W, WZB, WZBRONZE, "WIZARDS", WZB, WZBRONZE, WZB, WZBRONZE),
    away: k(WZB, WZBRONZE, K, "WASHINGTON", W, WZBRONZE, W, WZBRONZE),
    alt: k(K, WZBRONZE, WZB, "WIZARDS", W, WZBRONZE, W, WZBRONZE),
  },
};

/** Eastern legends' own seasons' City jerseys (2017-18 on), by locker key. */
export const EAST_CITY: Record<string, JerseyKit> = {
  // Celtics: 2017-18 gray parquet, green letters trimmed white (Horford, Irving); 2019-20 green, gold "BOSTON" trimmed
  // black (Walker); 2023-24 white, dark green trimmed brown, woodgrain (White, Brown); 2024-25 black, Action green (Tatum).
  "67-celtics-42": k("#8A8D8F", CG, W, "CELTICS", CG, W, CG, W),
  "50-celtics-11": k("#8A8D8F", CG, W, "CELTICS", CG, W, CG, W),
  "190-celtics-8": k(CG, CGOLD, K, "BOSTON", CGOLD, K, CGOLD, K),
  "283-celtics-9": k(W, CDG, "#7B4B2A", "CELTICS", CDG, "#7B4B2A", CDG, "#7B4B2A", "panels", "#7B4B2A"),
  "166": k(W, CDG, "#7B4B2A", "CELTICS", CDG, "#7B4B2A", CDG, "#7B4B2A", "panels", "#7B4B2A"),
  "46": k(K, "#3DDC84", K, "CELTICS", "#3DDC84", K, "#3DDC84", K, "panels", "#3DDC84"),
  // 76ers: 2018-19 white, blue letters and stars (Butler); 2020-21 black Boathouse Row, white "PHILADELPHIA" with blue
  // drop shadows (Simmons); 2022-23 white, red letters, blue trim (Embiid); 2025-26 navy Liberty Bell (Maxey).
  "174-76ers-23": k(W, SB, SR, "PHILADELPHIA", SB, W, SB, W, "stars", SB),
  "397": k(K, SB, W, "PHILADELPHIA", W, SB, W, SB),
  "45": k(W, SR, SB, "PHILADELPHIA", SR, SB, SR, SB, "panels", SR),
  "274": k(SN, SR, W, "PHILADELPHIA", W, SR, W, SR),
  // Bucks 2020-21: Great Lakes blues, "MILWAUKEE" in cream (Giannis, Holiday).
  "9": k(BLB, BCR, "#00395D", "MILWAUKEE", BCR, "#00395D", BCR, "#00395D", "panels", "#00395D"),
  "65-bucks-21": k(BLB, BCR, "#00395D", "MILWAUKEE", BCR, "#00395D", BCR, "#00395D", "panels", "#00395D"),
  // Cavaliers 2024-25: light blue, "THE LAND" in white, the Museum of Art sketches (Mitchell, Mobley).
  "182-cavaliers-45": k("#8FC1E3", W, CAVW, "THE LAND", W, CAVW, W, CAVW),
  "180": k("#8FC1E3", W, CAVW, "THE LAND", W, CAVW, W, CAVW),
  // Heat: 2019-20 light blue Vice (Adebayo); 2021-22 black, a mashup of old lettering (Butler).
  "173": k(VBLUE, VPINK, K, "MIAMI", VPINK, K, K, VPINK),
  "174": k(K, HEAT, HO, "MIAMI", W, HEAT, HO, HEAT, "panels", HEAT),
  // Knicks 2025-26: the late-90s white without the black (Brunson, Towns, Anunoby).
  "177": k(W, NB, NO, "NEW YORK", NB, NO, NO, NB),
  "172-knicks-32": k(W, NB, NO, "NEW YORK", NB, NO, NO, NB),
  "279-knicks-8": k(W, NB, NO, "NEW YORK", NB, NO, NO, NB),
  // Nets: 2020-21 black, Basquiat-style "BKLYN" with multicolored stripes (Harden); 2021-22 navy with the 1990s "NETS",
  // argyle and a red stripe with stars (Durant).
  "26-nets-13": k(K, "#F2C80F", "#E03A3E", "BKLYN", W, "#E03A3E", W, "#E03A3E", "zig", "#2F7DE1"),
  "16-nets-7": k(NN, NR, SILVER, "NETS", W, NR, W, NR, "stars", NR),
  // Pacers: 2017-18 navy, yellow racing-flag stripe (Oladipo); 2024-25 white, graffiti "INDY" in light blue and
  // yellow (Haliburton).
  "336-pacers-4": k(PN, PY, W, "INDIANA", PY, W, PY, PN, "sash", PY),
  "167": k(W, PLB, PY, "INDY", PLB, K, K, PY, "panels", PY),
  // Pistons 2025-26: black with teal, yellow and maroon (Cunningham).
  "301": k(K, DTEAL, "#FDBB30", "DETROIT", W, DTEAL, W, DMAROON, "flames", DTEAL),
  // Raptors: 2018-19 OVO black and gold "NORTH" (Leonard); 2025-26 the dino in red and white on black (Barnes).
  "42-raptors-2": k(K, RGOLD, K, "NORTH", RGOLD, K, RGOLD, K, "zig", RGOLD),
  "273": k(K, RR, W, "RAPTORS", W, RR, RR, W),
};
