/**
 * Builds src/content/seasonAwards.json: what each player won in each season,
 * for the season versions in the pools ("1980 Kareem Abdul-Jabbar" won MVP and
 * the title that year), keyed by the pools' player id and season.
 *
 * Source: Basketball-Reference's season tables, as collected in
 * github.com/sumitrodatta/bball-reference-datasets (Data/*.csv), plus the
 * lists below that those tables don't have (champions, Finals MVPs) and the
 * 2025-26 awards, which came after the tables' last update. Run with the
 * dataset's Data folder:
 *
 *   npx tsx scripts/data/build-season-awards.ts <path to Data>
 *   npx tsx scripts/data/build-pool-data.ts
 *
 * It prints a check against the pools' own career-so-far accolades ("6x MVP"
 * on a 1980 card): counting this table's awards up to each card's season
 * should give the same numbers.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { PoolEntry } from "@/domain/types";

const root = join(__dirname, "../..");
const dataDir = process.argv[2];
if (!dataDir) throw new Error("Usage: npx tsx scripts/data/build-season-awards.ts <bball-reference-datasets/Data>");

// ── CSV ─────────────────────────────────────────────────────────────
function readCsv(file: string): Record<string, string>[] {
  const text = readFileSync(join(dataDir, file), "utf8");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

/** Names compared without accents, punctuation or suffixes ("Nikola Jokić" = "Nikola Jokic"). */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’]/g, "")
    .replace(/-/g, " ")
    .replace(/\b(jr|sr|ii|iii|iv)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

// ── What the tables don't have ──────────────────────────────────────
/** Each season's champion (Basketball-Reference team abbreviations), BAA/NBA and ABA. */
const CHAMPIONS: Record<number, string[]> = {
  1947: ["PHW"],
  1948: ["BLB"],
  1949: ["MNL"],
  1950: ["MNL"],
  1951: ["ROC"],
  1952: ["MNL"],
  1953: ["MNL"],
  1954: ["MNL"],
  1955: ["SYR"],
  1956: ["PHW"],
  1957: ["BOS"],
  1958: ["STL"],
  1959: ["BOS"],
  1960: ["BOS"],
  1961: ["BOS"],
  1962: ["BOS"],
  1963: ["BOS"],
  1964: ["BOS"],
  1965: ["BOS"],
  1966: ["BOS"],
  1967: ["PHI"],
  1968: ["BOS", "PTP"],
  1969: ["BOS", "OAK"],
  1970: ["NYK", "INA"],
  1971: ["MIL", "UTS"],
  1972: ["LAL", "INA"],
  1973: ["NYK", "INA"],
  1974: ["BOS", "NYA"],
  1975: ["GSW", "KEN"],
  1976: ["BOS", "NYA"],
  1977: ["POR"],
  1978: ["WSB"],
  1979: ["SEA"],
  1980: ["LAL"],
  1981: ["BOS"],
  1982: ["LAL"],
  1983: ["PHI"],
  1984: ["BOS"],
  1985: ["LAL"],
  1986: ["BOS"],
  1987: ["LAL"],
  1988: ["LAL"],
  1989: ["DET"],
  1990: ["DET"],
  1991: ["CHI"],
  1992: ["CHI"],
  1993: ["CHI"],
  1994: ["HOU"],
  1995: ["HOU"],
  1996: ["CHI"],
  1997: ["CHI"],
  1998: ["CHI"],
  1999: ["SAS"],
  2000: ["LAL"],
  2001: ["LAL"],
  2002: ["LAL"],
  2003: ["SAS"],
  2004: ["DET"],
  2005: ["SAS"],
  2006: ["MIA"],
  2007: ["SAS"],
  2008: ["BOS"],
  2009: ["LAL"],
  2010: ["LAL"],
  2011: ["DAL"],
  2012: ["MIA"],
  2013: ["MIA"],
  2014: ["SAS"],
  2015: ["GSW"],
  2016: ["CLE"],
  2017: ["GSW"],
  2018: ["GSW"],
  2019: ["TOR"],
  2020: ["LAL"],
  2021: ["MIL"],
  2022: ["GSW"],
  2023: ["DEN"],
  2024: ["BOS"],
  2025: ["OKC"],
  2026: ["NYK"],
};

/** Finals MVPs (and the ABA's playoff MVPs, which the pools count as Finals MVP). */
const FINALS_MVPS: Record<number, string[]> = {
  1969: ["Jerry West"],
  1970: ["Willis Reed"],
  1971: ["Kareem Abdul-Jabbar"],
  1972: ["Wilt Chamberlain"],
  1973: ["Willis Reed"],
  1974: ["John Havlicek"],
  1975: ["Rick Barry"],
  1976: ["Jo Jo White"],
  1977: ["Bill Walton"],
  1978: ["Wes Unseld"],
  1979: ["Dennis Johnson"],
  1980: ["Magic Johnson"],
  1981: ["Cedric Maxwell"],
  1982: ["Magic Johnson"],
  1983: ["Moses Malone"],
  1984: ["Larry Bird"],
  1985: ["Kareem Abdul-Jabbar"],
  1986: ["Larry Bird"],
  1987: ["Magic Johnson"],
  1988: ["James Worthy"],
  1989: ["Joe Dumars"],
  1990: ["Isiah Thomas"],
  1991: ["Michael Jordan"],
  1992: ["Michael Jordan"],
  1993: ["Michael Jordan"],
  1994: ["Hakeem Olajuwon"],
  1995: ["Hakeem Olajuwon"],
  1996: ["Michael Jordan"],
  1997: ["Michael Jordan"],
  1998: ["Michael Jordan"],
  1999: ["Tim Duncan"],
  2000: ["Shaquille O'Neal"],
  2001: ["Shaquille O'Neal"],
  2002: ["Shaquille O'Neal"],
  2003: ["Tim Duncan"],
  2004: ["Chauncey Billups"],
  2005: ["Tim Duncan"],
  2006: ["Dwyane Wade"],
  2007: ["Tony Parker"],
  2008: ["Paul Pierce"],
  2009: ["Kobe Bryant"],
  2010: ["Kobe Bryant"],
  2011: ["Dirk Nowitzki"],
  2012: ["LeBron James"],
  2013: ["LeBron James"],
  2014: ["Kawhi Leonard"],
  2015: ["Andre Iguodala"],
  2016: ["LeBron James"],
  2017: ["Kevin Durant"],
  2018: ["Kevin Durant"],
  2019: ["Kawhi Leonard"],
  2020: ["LeBron James"],
  2021: ["Giannis Antetokounmpo"],
  2022: ["Stephen Curry"],
  2023: ["Nikola Jokić"],
  2024: ["Jaylen Brown"],
  2025: ["Shai Gilgeous-Alexander"],
  2026: ["Jalen Brunson"],
};

/** 2025-26, announced after the tables' last update (NBA.com, ESPN, theScore, May–June 2026). */
const AWARDS_2026: { award: string; players: string[] }[] = [
  { award: "MVP", players: ["Shai Gilgeous-Alexander"] },
  { award: "DPOY", players: ["Victor Wembanyama"] },
  { award: "Rookie of the Year", players: ["Cooper Flagg"] },
  { award: "Sixth Man of the Year", players: ["Keldon Johnson"] },
  { award: "Most Improved", players: ["Nickeil Alexander-Walker"] },
  {
    award: "All-NBA 1st",
    players: ["Nikola Jokić", "Shai Gilgeous-Alexander", "Victor Wembanyama", "Cade Cunningham", "Luka Dončić"],
  },
  {
    award: "All-NBA 2nd",
    players: ["Jaylen Brown", "Jalen Brunson", "Kevin Durant", "Kawhi Leonard", "Donovan Mitchell"],
  },
  { award: "All-NBA 3rd", players: ["Jalen Duren", "Chet Holmgren", "Jalen Johnson", "Tyrese Maxey", "Jamal Murray"] },
  {
    award: "All-Defense 1st",
    players: ["Victor Wembanyama", "Chet Holmgren", "Rudy Gobert", "Ausar Thompson", "Derrick White"],
  },
  {
    award: "All-Defense 2nd",
    players: ["Dyson Daniels", "Scottie Barnes", "OG Anunoby", "Bam Adebayo", "Cason Wallace"],
  },
];

// ── Players and seasons ─────────────────────────────────────────────
const seasonInfo = readCsv("Player Season Info.csv");
/** Basketball-Reference id by (name, season): several when two players share a name that season. */
const idsByName = new Map<string, Set<string>>();
/** A player-season's teams (abbreviations, not the multi-team totals row). */
const teamsOf = new Map<string, Set<string>>();
for (const r of seasonInfo) {
  const k = `${norm(r.player)}|${r.season}`;
  (idsByName.get(k) ?? idsByName.set(k, new Set()).get(k)!).add(r.player_id);
  if (!/^\dTM$|^TOT$/.test(r.team)) {
    const t = `${r.player_id}|${r.season}`;
    (teamsOf.get(t) ?? teamsOf.set(t, new Set()).get(t)!).add(r.team);
  }
}
/** Team name ("Los Angeles Lakers") by abbreviation and season. */
const teamName = new Map(readCsv("Team Abbrev.csv").map((r) => [`${r.abbreviation}|${r.season}`, r.team]));
const nicknameMatches = (abbr: string, season: number, nickname: string) =>
  (teamName.get(`${abbr}|${season}`) ?? "").toLowerCase().endsWith(nickname.toLowerCase());

/** Names the pools write differently from Basketball-Reference. */
const ALIASES: Record<string, string> = {
  "Nate Archibald": "Tiny Archibald",
  "Penny Hardaway": "Anfernee Hardaway",
  "Cliff Robinson": "Clifford Robinson",
  "Ron Artest": "Metta World Peace",
  "Rashad Lewis": "Rashard Lewis",
  "Pat Beverley": "Patrick Beverley",
  "Herb Jones": "Herbert Jones",
  "Carlton Carrington": "Bub Carrington",
};

/** The Basketball-Reference id of a name in a season, using the team to pick between namesakes. */
function idOf(name: string, season: number, team?: string): string | null {
  const ids = Array.from(idsByName.get(`${norm(ALIASES[name] ?? name)}|${season}`) ?? []);
  if (ids.length <= 1) return ids[0] ?? null;
  const onTeam = team
    ? ids.filter((id) => Array.from(teamsOf.get(`${id}|${season}`) ?? []).some((a) => nicknameMatches(a, season, team)))
    : [];
  return onTeam.length === 1 ? onTeam[0] : null;
}

// ── Awards by Basketball-Reference id and season ────────────────────
const won = new Map<string, Set<string>>();
const give = (id: string | null, season: number | string, award: string) => {
  if (!id) return;
  const k = `${id}|${season}`;
  (won.get(k) ?? won.set(k, new Set()).get(k)!).add(award);
};

const SHARE_AWARDS: Record<string, string> = {
  "nba mvp": "MVP",
  "nba dpoy": "DPOY",
  "nba roy": "Rookie of the Year",
  "baa roy": "Rookie of the Year",
  "nba smoy": "Sixth Man of the Year",
  "nba mip": "Most Improved",
  "aba mvp": "ABA MVP",
  "aba roy": "Rookie of the Year",
};
for (const r of readCsv("Player Award Shares.csv"))
  if (r.winner === "TRUE" && SHARE_AWARDS[r.award]) give(r.player_id, r.season, SHARE_AWARDS[r.award]);

const TEAM_TYPES: Record<string, string> = {
  "All-NBA": "All-NBA",
  "All-BAA": "All-NBA",
  "All-ABA": "All-ABA",
  "All-Defense": "All-Defense",
};
for (const r of readCsv("End of Season Teams.csv")) {
  const type = TEAM_TYPES[r.type];
  if (type) give(r.player_id, r.season, `${type} ${r.number_tm}`);
}
for (const r of readCsv("All-Star Selections.csv")) give(r.player_id, r.season, "All-Star");

// Scoring champions: the most points through 1969 (the rule then), the best average after, among players who
// played at least 70% of the most games anyone played that season or scored 1,400 points (the old minimum).
{
  const totals = readCsv("Player Totals.csv");
  const perGame = readCsv("Player Per Game.csv");
  const oneRow = <T extends Record<string, string>>(rows: T[]) => {
    const multi = new Set(
      rows.filter((r) => /^\dTM$|^TOT$/.test(r.team)).map((r) => `${r.player_id}|${r.season}|${r.lg}`),
    );
    return rows.filter((r) => /^\dTM$|^TOT$/.test(r.team) || !multi.has(`${r.player_id}|${r.season}|${r.lg}`));
  };
  const groups = new Map<string, Record<string, string>[]>();
  for (const r of oneRow(Number(totals[0]?.season) ? totals : totals)) {
    const k = `${r.season}|${r.lg}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  const ppg = new Map(oneRow(perGame).map((r) => [`${r.player_id}|${r.season}|${r.lg}`, Number(r.pts_per_game)]));
  groups.forEach((rows, k) => {
    const [season, lg] = k.split("|");
    if (lg !== "NBA" && lg !== "BAA" && lg !== "ABA") return;
    const most = Math.max(...rows.map((r) => Number(r.g) || 0));
    const qualified = rows.filter((r) => (Number(r.g) || 0) >= 0.7 * most || (Number(r.pts) || 0) >= 1400);
    const score = (r: Record<string, string>) =>
      Number(season) <= 1969 ? Number(r.pts) || 0 : (ppg.get(`${r.player_id}|${season}|${lg}`) ?? 0);
    const best = qualified.reduce((a, b) => (score(b) > score(a) ? b : a), qualified[0]);
    if (best && Number(season) <= 2026) give(best.player_id, season, "Scoring Champ");
  });
}

for (const [season, names] of Object.entries(FINALS_MVPS))
  for (const name of names) {
    const id = idOf(name, Number(season));
    if (!id) throw new Error(`No ${season} season for Finals MVP ${name}`);
    give(id, season, "Finals MVP");
  }
for (const { award, players } of AWARDS_2026)
  for (const name of players) {
    const id = idOf(name, 2026);
    if (!id) throw new Error(`No 2026 season for ${name} (${award})`);
    give(id, 2026, award);
  }

// ── The pools' season versions ──────────────────────────────────────
const poolDir = join(root, "src/content/pools");
const entries: PoolEntry[] = readdirSync(poolDir)
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => JSON.parse(readFileSync(join(poolDir, f), "utf8")) as PoolEntry[]);
const versions = new Map<string, PoolEntry>();
for (const e of entries) if (e.season) versions.set(`${e.playerId}|${e.season}`, e);

/** Every player's Basketball-Reference id, from any of his season versions that matches. */
const bref = new Map<number, string>();
const unmatched: string[] = [];
versions.forEach((e) => {
  const id = idOf(e.name, e.season!, e.team);
  if (id && !bref.has(e.playerId)) bref.set(e.playerId, id);
});
versions.forEach((e) => {
  if (!bref.has(e.playerId)) unmatched.push(`${e.name} ${e.season} ${e.team}`);
});

// Order in which a season's awards show on a card.
const ORDER = [
  "Champion",
  "Finals MVP",
  "MVP",
  "ABA MVP",
  "DPOY",
  "Scoring Champ",
  "Rookie of the Year",
  "Sixth Man of the Year",
  "Most Improved",
  "All-NBA 1st",
  "All-NBA 2nd",
  "All-NBA 3rd",
  "All-ABA 1st",
  "All-ABA 2nd",
  "All-Defense 1st",
  "All-Defense 2nd",
  "All-Star",
];
const rank = (a: string) => (ORDER.indexOf(a) < 0 ? ORDER.length : ORDER.indexOf(a));

const out: Record<string, Record<string, string[]>> = {};
versions.forEach((e) => {
  const id = bref.get(e.playerId);
  if (!id) return;
  const season = e.season!;
  const awards = new Set(won.get(`${id}|${season}`) ?? []);
  // Champion: the team on this card won the title that season.
  if ((CHAMPIONS[season] ?? []).some((abbr) => nicknameMatches(abbr, season, e.team))) awards.add("Champion");
  if (awards.size === 0) return;
  (out[e.playerId] ??= {})[season] = Array.from(awards).sort((a, b) => rank(a) - rank(b));
});

// ── Check against the career-so-far accolades ───────────────────────
// Each card's "Nx Label" should equal this table's count of Label up to its season (over every season we know of
// for that player, not only the cards: a 1977 MVP counts on a 1980 card).
const CAREER: Record<string, (a: string) => boolean> = {
  MVP: (a) => a === "MVP",
  "Finals MVP": (a) => a === "Finals MVP",
  Champion: (a) => a === "Champion",
  DPOY: (a) => a === "DPOY",
  "Rookie of the Year": (a) => a === "Rookie of the Year",
  "Sixth Man of the Year": (a) => a === "Sixth Man of the Year",
  "Most Improved": (a) => a === "Most Improved",
  "Scoring Champ": (a) => a === "Scoring Champ",
  "All-NBA": (a) => a.startsWith("All-NBA"),
  "All-Defense": (a) => a.startsWith("All-Defense"),
  "All-Star": (a) => a === "All-Star",
  "ABA MVP": (a) => a === "ABA MVP",
  "All-ABA": (a) => a.startsWith("All-ABA"),
};
const champSeasons = new Map<string, number[]>(); // a player's title seasons, from every team he was on
const titles = (id: string) => {
  let list = champSeasons.get(id);
  if (!list) {
    list = [];
    for (const [season, abbrs] of Object.entries(CHAMPIONS))
      if (abbrs.some((a) => teamsOf.get(`${id}|${season}`)?.has(a))) list.push(Number(season));
    champSeasons.set(id, list);
  }
  return list;
};
const stats = new Map<string, { ok: number; off: number; examples: string[] }>();
versions.forEach((e) => {
  const id = bref.get(e.playerId);
  if (!id) return;
  for (const label of e.accolades) {
    const m = /^(?:(\d+)x )?(.+)$/.exec(label);
    if (!m || !CAREER[m[2]]) continue;
    const want = Number(m[1] ?? 1);
    let have = 0;
    if (m[2] === "Champion") have = titles(id).filter((s) => s <= e.season!).length;
    else
      won.forEach((awards, k) => {
        const [pid, season] = k.split("|");
        if (pid === id && Number(season) <= e.season!)
          awards.forEach((a) => {
            if (CAREER[m[2]](a)) have++;
          });
      });
    const s = stats.get(m[2]) ?? stats.set(m[2], { ok: 0, off: 0, examples: [] }).get(m[2])!;
    if (have === want) s.ok++;
    else {
      s.off++;
      if (s.examples.length < 4) s.examples.push(`${e.name} ${e.season}: card ${want}, table ${have}`);
    }
  }
});

writeFileSync(join(root, "src/content/seasonAwards.json"), JSON.stringify(out) + "\n");
const cards = Array.from(versions.values()).filter((e) => out[e.playerId]?.[e.season!]).length;
console.log(`${versions.size} season versions, ${bref.size} players matched; ${unmatched.length} versions unmatched`);
console.log(`${cards} versions won something that season`);
if (unmatched.length)
  console.log(`Unmatched: ${Array.from(new Set(unmatched.map((u) => u.replace(/ \d{4} .*/, "")))).join("; ")}`);
console.log("\nCheck against the cards' career-so-far counts:");
stats.forEach((s, label) =>
  console.log(
    `  ${label}: ${s.ok} agree, ${s.off} differ${s.examples.length ? ` (e.g. ${s.examples.join("; ")})` : ""}`,
  ),
);
