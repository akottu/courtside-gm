import type { JerseyDetail } from "./jerseyDesigns";
import type { JerseyEra, Kit, KitLook, TeamKits } from "./jerseyEras";

/**
 * The teams outside the locker's forty, by era and in three kits like the forty (TEAM_KITS in jerseyEras.ts): the
 * old BAA and ABA teams in the colors they wore that season (the Floridians' 1970 stripes, the Squires' orange and
 * brown year), and the movie, celebrity and college teams in their own. Nobody buys these kits (no locker jersey
 * wears them); every player of the team wears the free one, in his season's era.
 */

const W = "#FFFFFF";
const K = "#0A0A0A";

/** A kit: its name, then body, trim, piping and number colors, its detail, and the number's outline. */
const k = (
  name: string,
  body: string,
  trim: string,
  inner: string,
  number: string,
  detail: JerseyDetail,
  numberOutline?: string,
): KitLook => ({ name, body, trim, inner, number, detail, ...(numberOutline ? { numberOutline } : {}) });

const era = (label: string, away: KitLook, home: KitLook, alt: KitLook, from?: number, to?: number): JerseyEra => ({
  ...(from === undefined ? {} : { from }),
  ...(to === undefined ? {} : { to }),
  label,
  kits: { away, home, alt } satisfies Record<Kit, KitLook>,
});

const team = (...eras: JerseyEra[]): TeamKits => ({ free: "away", eras });

const plain: JerseyDetail = { kind: "plain" };
const stripes = (outer: string, inner: string): JerseyDetail => ({ kind: "sideStripes", outer, inner });
const panels = (color: string, line?: string): JerseyDetail => ({
  kind: "sidePanels",
  color,
  narrow: true,
  ...(line ? { line } : {}),
});
const stars = (band: string, dots: string): JerseyDetail => ({ kind: "starBand", band, stars: dots });

// Colors used by several teams.
const NAVY = "#0C2340";
const RED = "#C8102E";
const ROYAL = "#003DA5";
const GOLD = "#FFC72C";

export const OTHER_TEAM_KITS: Record<string, TeamKits> = {
  // Syracuse Nationals (1946-63): blue and red.
  Nationals: team(
    era(
      "Syracuse",
      k("Blue", ROYAL, RED, W, W, stripes(RED, W), RED),
      k("White", W, ROYAL, RED, RED, stripes(RED, ROYAL), ROYAL),
      k("Red", RED, ROYAL, W, W, plain, ROYAL),
    ),
  ),
  // Charlotte Bobcats: orange (2004-06), Bobcats blue (2006-12), then navy and Carolina blue as the "Cats" (2012-14).
  Bobcats: team(
    era(
      "Bobcats orange",
      k("Orange", "#F26532", "#2E5DA8", K, W, panels("#2E5DA8", K), "#2E5DA8"),
      k("White", W, "#F26532", "#2E5DA8", "#F26532", panels("#2E5DA8", "#F26532"), "#2E5DA8"),
      k("Blue", "#2E5DA8", "#F26532", K, W, panels("#F26532", K), "#F26532"),
      undefined,
      2006,
    ),
    era(
      "Bobcats blue",
      k("Blue", "#2E5DA8", "#F26532", "#A2AAAD", W, panels("#A2AAAD", "#F26532"), "#F26532"),
      k("White", W, "#2E5DA8", "#F26532", "#2E5DA8", panels("#F26532", "#2E5DA8"), "#F26532"),
      k("Orange", "#F26532", "#2E5DA8", K, W, panels("#2E5DA8", K), "#2E5DA8"),
      2007,
      2012,
    ),
    era(
      "Cats",
      k("Navy", NAVY, "#6CACE4", "#F26532", "#6CACE4", panels("#6CACE4", "#F26532"), W),
      k("White", W, NAVY, "#F26532", "#6CACE4", panels(NAVY, "#F26532"), NAVY),
      k("Carolina Blue", "#6CACE4", NAVY, "#F26532", NAVY, panels(NAVY, "#F26532"), W),
      2013,
    ),
  ),
  // New Orleans Buccaneers (1967-70): red, white and blue.
  Buccaneers: team(
    era(
      "Bucs",
      k("Red", RED, W, NAVY, W, stripes(NAVY, W), NAVY),
      k("White", W, RED, NAVY, RED, stripes(NAVY, RED), NAVY),
      k("Navy", NAVY, RED, W, W, stripes(RED, W), RED),
    ),
  ),
  // The NBA All-Star Celebrity Game.
  Celebrity: team(
    era(
      "All-Star Celebrity",
      k("Black", "#161616", "#C9A227", W, W, stars("#C9A227", "#161616"), "#C9A227"),
      k("White", W, "#161616", "#C9A227", "#161616", stars("#161616", "#C9A227"), "#C9A227"),
      k("Red", RED, "#C9A227", W, W, stars("#C9A227", RED), "#161616"),
    ),
  ),
  // Indianapolis Olympians (1949-53).
  Olympians: team(
    era(
      "Indianapolis",
      k("Red", "#B22234", "#1D2D5C", W, W, { kind: "shoulders", color: "#1D2D5C" }, "#1D2D5C"),
      k("White", W, "#B22234", "#1D2D5C", "#1D2D5C", { kind: "shoulders", color: "#B22234" }, "#B22234"),
      k("Navy", "#1D2D5C", "#B22234", W, W, { kind: "shoulders", color: "#B22234" }, "#B22234"),
    ),
  ),
  // Washington Capitols (1946-51); the Washington Caps (1969-70) kept the Oakland Oaks' green and gold.
  Capitols: team(
    era(
      "Washington Capitols",
      k("Navy", NAVY, RED, W, W, stripes(RED, W), RED),
      k("White", W, NAVY, RED, NAVY, stripes(RED, NAVY), RED),
      k("Red", RED, NAVY, W, W, plain, NAVY),
      undefined,
      1951,
    ),
    era(
      "Washington Caps",
      k("Green", "#007A33", GOLD, W, GOLD, stripes(GOLD, W), "#004F21"),
      k("White", W, "#007A33", GOLD, "#007A33", stripes(GOLD, "#007A33"), GOLD),
      k("Gold", GOLD, "#007A33", W, "#007A33", stripes("#007A33", W), W),
      1952,
    ),
  ),
  // Carolina Cougars: Carolina blue and cardinal (1969-71), then green and blue (1971-74).
  Cougars: team(
    era(
      "Carolina blue",
      k("Carolina Blue", "#6FA8DC", "#C41E3A", W, W, panels("#C41E3A", W), "#C41E3A"),
      k("White", W, "#6FA8DC", "#C41E3A", "#6FA8DC", panels("#C41E3A", "#6FA8DC"), "#C41E3A"),
      k("Cardinal", "#C41E3A", "#6FA8DC", W, W, panels("#6FA8DC", W), "#6FA8DC"),
      undefined,
      1971,
    ),
    era(
      "Green and blue",
      k("Green", "#00843D", "#0046AD", W, W, stripes("#0046AD", W), "#0046AD"),
      k("White", W, "#00843D", "#0046AD", "#00843D", stripes("#0046AD", "#00843D"), "#0046AD"),
      k("Blue", "#0046AD", "#00843D", W, W, stripes("#00843D", W), "#00843D"),
      1972,
    ),
  ),
  // Virginia Squires: red, white and blue (1970-74), orange and seal brown (1974-75), blue and orange (1975-76).
  Squires: team(
    era(
      "Red, white and blue",
      k("Red", "#D50032", "#053CA4", W, W, stripes("#053CA4", W), "#053CA4"),
      k("White", W, "#D50032", "#053CA4", "#D50032", stripes("#053CA4", "#D50032"), "#053CA4"),
      k("Blue", "#053CA4", "#D50032", W, W, stripes("#D50032", W), "#D50032"),
      undefined,
      1974,
    ),
    era(
      "Orange and brown",
      k("Brown", "#4E2A1E", "#E35205", W, "#E35205", stripes("#E35205", W), W),
      k("White", W, "#4E2A1E", "#E35205", "#E35205", stripes("#4E2A1E", "#E35205"), "#4E2A1E"),
      k("Orange", "#E35205", "#4E2A1E", W, W, stripes("#4E2A1E", W), "#4E2A1E"),
      1975,
      1975,
    ),
    era(
      "Blue and orange",
      k("Blue", "#0046AD", "#F58426", W, W, panels("#F58426", W), "#F58426"),
      k("White", W, "#0046AD", "#F58426", "#0046AD", panels("#F58426", "#0046AD"), "#F58426"),
      k("Orange", "#F58426", "#0046AD", W, W, panels("#0046AD", W), "#0046AD"),
      1976,
    ),
  ),
  // Chicago Stags (1946-50).
  Stags: team(
    era(
      "Chicago",
      k("Red", "#CE1141", "#1D1160", W, W, { kind: "shoulders", color: "#1D1160" }, "#1D1160"),
      k("White", W, "#CE1141", "#1D1160", "#CE1141", { kind: "shoulders", color: "#1D1160" }, "#1D1160"),
      k("Navy", "#1D1160", "#CE1141", W, W, { kind: "shoulders", color: "#CE1141" }, "#CE1141"),
    ),
  ),
  // Dallas (and for a year Texas) Chaparrals (1967-73): red, white and blue.
  Chaparrals: team(
    era(
      "Chaps",
      k("Red", RED, W, NAVY, W, panels(NAVY, W), NAVY),
      k("White", W, NAVY, RED, NAVY, panels(RED, NAVY), RED),
      k("Navy", NAVY, RED, W, W, panels(RED, W), RED),
    ),
  ),
  // The Anderson Packers (1949-50), then the Chicago Packers (1961-62).
  Packers: team(
    era(
      "Anderson",
      k("Navy", "#002B5C", RED, W, W, plain, RED),
      k("White", W, "#002B5C", RED, "#002B5C", plain, RED),
      k("Red", RED, "#002B5C", W, W, plain, "#002B5C"),
      undefined,
      1950,
    ),
    era(
      "Chicago",
      k("Blue", "#1D4F91", "#F58426", W, W, stripes("#F58426", W), "#F58426"),
      k("White", W, "#1D4F91", "#F58426", "#1D4F91", stripes("#F58426", "#1D4F91"), "#F58426"),
      k("Orange", "#F58426", "#1D4F91", W, W, stripes("#1D4F91", W), "#1D4F91"),
      1951,
    ),
  ),
  // Tri-Cities Blackhawks (1946-51).
  Blackhawks: team(
    era(
      "Tri-Cities",
      k("Red", RED, K, W, W, { kind: "shoulders", color: K }, K),
      k("White", W, RED, K, RED, { kind: "shoulders", color: K }, K),
      k("Black", "#1A1A1A", RED, W, W, { kind: "shoulders", color: RED }, RED),
    ),
  ),
  // Chicago Zephyrs (1962-63), on their way to Baltimore.
  Zephyrs: team(
    era(
      "Chicago",
      k("Navy", "#002B5C", "#F58426", W, W, { kind: "pinstripes", color: "#1D4F91" }, "#F58426"),
      k("White", W, "#002B5C", "#F58426", "#002B5C", { kind: "pinstripes", color: "#D9DEE8" }, "#F58426"),
      k("Orange", "#F58426", "#002B5C", W, W, { kind: "pinstripes", color: "#E06F14" }, "#002B5C"),
    ),
  ),
  // Minnesota Muskies (1967-68): blue and gold.
  Muskies: team(
    era(
      "Minnesota",
      k("Blue", "#1F4E9B", GOLD, W, GOLD, panels(GOLD, W), "#0C2A5C"),
      k("White", W, "#1F4E9B", GOLD, "#1F4E9B", panels(GOLD, "#1F4E9B"), GOLD),
      k("Gold", GOLD, "#1F4E9B", W, "#1F4E9B", panels("#1F4E9B", W), W),
    ),
  ),
  // Providence Steamrollers (1946-49).
  Steamrollers: team(
    era(
      "Providence",
      k("Blue", "#1F4E79", "#B0B7BC", W, W, plain, "#0E2A44"),
      k("White", W, "#1F4E79", "#B0B7BC", "#1F4E79", plain, "#B0B7BC"),
      k("Silver", "#B0B7BC", "#1F4E79", W, "#1F4E79", plain, W),
    ),
  ),
  // The Tune Squad's colors: white with orange and blue, or blue.
  "Toon Squad": team(
    era(
      "Toon Squad",
      k("White", W, "#E8742C", "#1D4FBF", "#E8742C", stripes("#E8742C", "#1D4FBF"), "#1D4FBF"),
      k("Blue", "#1D4FBF", "#E8742C", W, W, stripes("#E8742C", W), "#E8742C"),
      k("Orange", "#E8742C", "#1D4FBF", W, W, stripes("#1D4FBF", W), "#1D4FBF"),
    ),
  ),
  // Uncle Drew's Harlem: old-school cream and brown.
  Harlem: team(
    era(
      "Harlem",
      k("Cream", "#F0E2C2", "#5B3A29", "#C08A3E", "#5B3A29", stripes("#5B3A29", "#C08A3E"), "#C08A3E"),
      k("Brown", "#5B3A29", "#E2C38B", W, "#E2C38B", stripes("#E2C38B", W), "#3A2418"),
      k("Black", "#1A1A1A", "#E2C38B", "#5B3A29", "#E2C38B", stripes("#E2C38B", "#5B3A29"), "#5B3A29"),
    ),
  ),
  // St. Louis Bombers (1946-50).
  Bombers: team(
    era(
      "St. Louis",
      k("Navy", NAVY, RED, W, W, { kind: "chestV", color: RED }, RED),
      k("White", W, NAVY, RED, NAVY, { kind: "chestV", color: RED }, RED),
      k("Red", RED, NAVY, W, W, { kind: "chestV", color: NAVY }, NAVY),
    ),
  ),
  // Cleveland Rebels (1946-47).
  Rebels: team(
    era(
      "Cleveland",
      k("Red", RED, NAVY, W, W, plain, NAVY),
      k("White", W, RED, NAVY, RED, plain, NAVY),
      k("Navy", NAVY, RED, W, W, plain, RED),
    ),
  ),
  // Pittsburgh Condors (1970-72): red and gold.
  Condors: team(
    era(
      "Pittsburgh",
      k("Red", RED, "#FFB81C", W, "#FFB81C", panels("#FFB81C", W), "#7A0A1C"),
      k("White", W, RED, "#FFB81C", RED, panels("#FFB81C", RED), "#FFB81C"),
      k("Gold", "#FFB81C", RED, W, RED, panels(RED, W), W),
    ),
  ),
  // Memphis Pros (1970-72): navy and scarlet, in the Bucs' uniforms made over.
  Pros: team(
    era(
      "Memphis",
      k("Navy", "#14234B", "#E4002B", W, W, stripes("#E4002B", W), "#E4002B"),
      k("White", W, "#14234B", "#E4002B", "#14234B", stripes("#E4002B", "#14234B"), "#E4002B"),
      k("Scarlet", "#E4002B", "#14234B", W, W, stripes("#14234B", W), "#14234B"),
    ),
  ),
  // Toronto Huskies (1946-47).
  Huskies: team(
    era(
      "Toronto",
      k("Navy", "#002F6C", W, "#B0B7BC", W, stripes(W, "#B0B7BC"), "#B0B7BC"),
      k("White", W, "#002F6C", "#B0B7BC", "#002F6C", stripes("#002F6C", "#B0B7BC"), "#B0B7BC"),
      k("Silver", "#B0B7BC", "#002F6C", W, "#002F6C", stripes("#002F6C", W), W),
    ),
  ),
  // Spirits of St. Louis (1974-76): burnt orange, black and white.
  Spirits: team(
    era(
      "St. Louis",
      k("Burnt Orange", "#CC5500", K, "#C0C0C0", W, panels(K, "#C0C0C0"), K),
      k("White", W, "#CC5500", K, "#CC5500", panels(K, "#CC5500"), K),
      k("Black", "#1A1A1A", "#CC5500", "#C0C0C0", "#CC5500", panels("#CC5500", "#C0C0C0"), W),
    ),
  ),
  // San Diego Conquistadors (1972-75): yellow and red.
  Conquistadors: team(
    era(
      "The Q's",
      k("Yellow", "#FFC72C", "#D2232A", W, "#D2232A", stripes("#D2232A", W), W),
      k("White", W, "#D2232A", "#FFC72C", "#D2232A", stripes("#FFC72C", "#D2232A"), "#FFC72C"),
      k("Red", "#D2232A", "#FFC72C", W, "#FFC72C", stripes("#FFC72C", W), "#7A0A1C"),
    ),
  ),
  // Detroit Falcons (1946-47).
  Falcons: team(
    era(
      "Detroit",
      k("Sky Blue", "#6CACE4", NAVY, W, W, { kind: "shoulders", color: NAVY }, NAVY),
      k("White", W, "#6CACE4", NAVY, NAVY, { kind: "shoulders", color: "#6CACE4" }, "#6CACE4"),
      k("Navy", NAVY, "#6CACE4", W, "#6CACE4", { kind: "shoulders", color: "#6CACE4" }, W),
    ),
  ),
  // Anaheim Amigos (1967-68): black and orange.
  Amigos: team(
    era(
      "Anaheim",
      k("Black", "#1A1A1A", "#E35205", W, "#E35205", stripes("#E35205", W), W),
      k("White", W, "#1A1A1A", "#E35205", "#E35205", stripes("#1A1A1A", "#E35205"), "#1A1A1A"),
      k("Orange", "#E35205", "#1A1A1A", W, "#1A1A1A", stripes("#1A1A1A", W), W),
    ),
  ),
  // Western University's Dolphins (Blue Chips): blue and gold.
  "Western University": team(
    era(
      "Dolphins",
      k("Blue", "#1B4E9B", "#F2C200", W, W, panels("#F2C200", W), "#F2C200"),
      k("White", W, "#1B4E9B", "#F2C200", "#1B4E9B", panels("#F2C200", "#1B4E9B"), "#F2C200"),
      k("Gold", "#F2C200", "#1B4E9B", W, "#1B4E9B", panels("#1B4E9B", W), W),
    ),
  ),
  // Pittsburgh Ironmen (1946-47): black and gold.
  Ironmen: team(
    era(
      "Pittsburgh",
      k("Black", "#1A1A1A", "#FFB81C", W, "#FFB81C", stripes("#FFB81C", W), W),
      k("White", W, "#1A1A1A", "#FFB81C", "#1A1A1A", stripes("#FFB81C", "#1A1A1A"), "#FFB81C"),
      k("Gold", "#FFB81C", "#1A1A1A", W, "#1A1A1A", stripes("#1A1A1A", W), W),
    ),
  ),
  // Memphis Tams (1972-74): Charlie Finley's kelly green and gold.
  Tams: team(
    era(
      "Memphis",
      k("Kelly Green", "#00843D", GOLD, W, GOLD, panels(GOLD, W), "#00552A"),
      k("White", W, "#00843D", GOLD, "#00843D", panels(GOLD, "#00843D"), GOLD),
      k("Gold", GOLD, "#00843D", W, "#00843D", panels("#00843D", W), W),
    ),
  ),
  // Venice Beach (White Men Can't Jump): streetball tanks.
  "Venice Beach": team(
    era(
      "Venice Beach",
      k("Sand", "#F6E7C1", "#D9532B", "#1F8A8A", "#D9532B", plain, "#1F8A8A"),
      k("Black", "#1A1A1A", "#D9532B", "#F6E7C1", "#F6E7C1", plain, "#D9532B"),
      k("Teal", "#1F8A8A", "#F6E7C1", "#D9532B", "#F6E7C1", plain, "#D9532B"),
    ),
  ),
  // Indianapolis Jets (1948-49).
  Jets: team(
    era(
      "Indianapolis",
      k("Navy", "#00205B", RED, W, W, stripes(RED, RED), RED),
      k("White", W, "#00205B", RED, "#00205B", stripes(RED, RED), RED),
      k("Red", RED, "#00205B", W, W, stripes("#00205B", "#00205B"), "#00205B"),
    ),
  ),
  // Memphis Sounds (1974-75): red and white.
  Sounds: team(
    era(
      "Memphis",
      k("Red", "#C8102E", W, K, W, { kind: "rainbowBand", colors: [W, "#C8102E", W] }, K),
      k("White", W, "#C8102E", K, "#C8102E", { kind: "rainbowBand", colors: ["#C8102E", W, "#C8102E"] }, K),
      k("Black", "#1A1A1A", "#C8102E", W, W, { kind: "rainbowBand", colors: ["#C8102E", W, "#C8102E"] }, "#C8102E"),
    ),
  ),
  // New Jersey Americans (1967-68): red, white and blue.
  Americans: team(
    era(
      "New Jersey",
      k("Red", RED, "#002F6C", W, W, stars("#002F6C", W), "#002F6C"),
      k("White", W, RED, "#002F6C", RED, stars("#002F6C", W), "#002F6C"),
      k("Blue", "#002F6C", RED, W, W, stars(RED, W), RED),
    ),
  ),
  // The Los Angeles Knights (Like Mike): purple and gold.
  Knights: team(
    era(
      "Los Angeles",
      k("Purple", "#2E1A47", "#C9A227", W, "#C9A227", panels("#C9A227", W), W),
      k("White", W, "#2E1A47", "#C9A227", "#2E1A47", panels("#C9A227", "#2E1A47"), "#C9A227"),
      k("Gold", "#C9A227", "#2E1A47", W, "#2E1A47", panels("#2E1A47", W), W),
    ),
  ),
  // Big State (He Got Game).
  "Big State": team(
    era(
      "Big State",
      k("Crimson", "#9E1B32", "#C9A227", W, W, stripes("#C9A227", W), "#C9A227"),
      k("White", W, "#9E1B32", "#C9A227", "#9E1B32", stripes("#C9A227", "#9E1B32"), "#C9A227"),
      k("Gold", "#C9A227", "#9E1B32", W, "#9E1B32", stripes("#9E1B32", W), W),
    ),
  ),
  // The Hickory Huskers (Hoosiers): maroon and gold, 1950s style.
  Hickory: team(
    era(
      "Huskers",
      k("Maroon", "#7A1F2B", "#E0B04B", W, "#E0B04B", plain, "#4A0F18"),
      k("White", W, "#7A1F2B", "#E0B04B", "#7A1F2B", plain, "#E0B04B"),
      k("Gold", "#E0B04B", "#7A1F2B", W, "#7A1F2B", plain, W),
    ),
  ),
  // The Beavers (Teen Wolf).
  Beavers: team(
    era(
      "Beavers",
      k("Green", "#1E5631", "#E0B04B", W, W, stripes("#E0B04B", W), "#E0B04B"),
      k("White", W, "#1E5631", "#E0B04B", "#1E5631", stripes("#E0B04B", "#1E5631"), "#E0B04B"),
      k("Gold", "#E0B04B", "#1E5631", W, "#1E5631", stripes("#1E5631", W), W),
    ),
  ),
  // The Flint Tropics (Semi-Pro): green, orange and sunshine.
  "Flint Tropics": team(
    era(
      "Tropics",
      k("Green", "#2DB34A", "#F5A623", "#FFE14D", W, stripes("#F5A623", "#FFE14D"), "#F5A623"),
      k("White", W, "#2DB34A", "#F5A623", "#2DB34A", stripes("#F5A623", "#FFE14D"), "#F5A623"),
      k("Orange", "#F5A623", "#2DB34A", "#FFE14D", W, stripes("#2DB34A", "#FFE14D"), "#2DB34A"),
    ),
  ),
  // Scarborough Shooting Stars (CEBL): turquoise, black, grey and white, and a starry "Galaxy" jersey.
  "Scarborough Shooting Stars": team(
    era(
      "Scarborough",
      k("Black", "#141414", "#30C5C5", "#8A8D8F", W, stripes("#30C5C5", "#8A8D8F"), "#30C5C5"),
      k("White", W, "#141414", "#30C5C5", "#141414", stripes("#30C5C5", "#8A8D8F"), "#30C5C5"),
      k("Galaxy", "#14123A", "#30C5C5", W, W, { kind: "fade", from: "#14123A", to: "#3B1C6B" }, "#30C5C5"),
    ),
  ),
  // Alabama State Hornets: black and gold.
  "Alabama State": team(
    era(
      "Hornets",
      k("Black", "#1A1A1A", "#C99700", W, "#C99700", panels("#C99700", W), W),
      k("White", W, "#1A1A1A", "#C99700", "#1A1A1A", panels("#C99700", "#1A1A1A"), "#C99700"),
      k("Gold", "#C99700", "#1A1A1A", W, "#1A1A1A", panels("#1A1A1A", W), W),
    ),
  ),
  // USC Trojans: cardinal and gold.
  USC: team(
    era(
      "Trojans",
      k("Cardinal", "#990000", GOLD, W, GOLD, plain, "#5A0000"),
      k("White", W, "#990000", GOLD, "#990000", plain, GOLD),
      k("Gold", GOLD, "#990000", W, "#990000", plain, W),
    ),
  ),
  // Chicago, in the city flag's colors: sky blue bars and red stars.
  Chicago: team(
    era(
      "Chicago",
      k("White", W, "#41B6E6", "#E4002B", "#E4002B", stars("#41B6E6", "#E4002B"), "#41B6E6"),
      k("Sky Blue", "#41B6E6", W, "#E4002B", W, stars(W, "#E4002B"), "#E4002B"),
      k("Red", "#E4002B", "#41B6E6", W, W, stars("#41B6E6", W), "#41B6E6"),
    ),
  ),
  // Louisville Cardinals: red, black and white.
  Louisville: team(
    era(
      "Cardinals",
      k("Red", "#AD0000", K, W, W, stripes(K, W), K),
      k("White", W, "#AD0000", K, "#AD0000", stripes(K, "#AD0000"), K),
      k("Black", "#1A1A1A", "#AD0000", W, W, stripes("#AD0000", W), "#AD0000"),
    ),
  ),
  // Miami Floridians: orange and blue (1968-70); then The Floridians in black, magenta and hot orange, the
  // stripes running up one side and no name on the front (1970-72).
  Floridians: team(
    era(
      "Miami",
      k("Orange", "#F26522", "#0046AD", W, W, stripes("#0046AD", W), "#0046AD"),
      k("White", W, "#F26522", "#0046AD", "#F26522", stripes("#0046AD", "#F26522"), "#0046AD"),
      k("Blue", "#0046AD", "#F26522", W, W, stripes("#F26522", W), "#F26522"),
      undefined,
      1970,
    ),
    era(
      "The Floridians",
      k(
        "Black",
        "#141414",
        "#E0218A",
        "#FF7F00",
        W,
        { kind: "rightStripes", colors: ["#E0218A", "#FF7F00"] },
        "#E0218A",
      ),
      k(
        "White",
        W,
        "#141414",
        "#E0218A",
        "#141414",
        { kind: "rightStripes", colors: ["#E0218A", "#FF7F00"] },
        "#E0218A",
      ),
      k(
        "Magenta",
        "#E0218A",
        "#141414",
        "#FF7F00",
        W,
        { kind: "rightStripes", colors: ["#FF7F00", "#141414"] },
        "#141414",
      ),
      1971,
    ),
  ),
};
