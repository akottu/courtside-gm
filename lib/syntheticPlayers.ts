/**
 * Generates deterministic synthetic "players" for the daily standings
 * so the leaderboard never looks empty. Uses a seeded LCG so the same
 * date always produces the same names/ratings.
 */

const NICKNAMES = [
  "hoopsgod", "bucketszn", "dimemaster", "fadeaway_king", "swish99",
  "anklebreaker", "boardman", "lob_city_kid", "triple_dub", "the_closer",
  "glass_cleaner", "sniper42", "paint_beast", "crossover_jk", "fast_break",
  "clutch_gene", "baseline_jay", "mid_range_god", "step_back_k", "no_look",
  "euro_stepper", "floater_kid", "pick_n_pop", "rim_protector", "bounce_back",
  "alley_oop_ace", "corner_3", "halfcourt_hero", "buzzer_beater", "sixth_man",
  "bench_mob", "hesi_pull_up", "post_spin", "sky_hook_fan", "heat_check",
  "charge_taker", "steal_artist", "block_party", "handles_4days", "silky_smooth",
  "the_naturall", "court_vision", "gravityy", "ice_in_veins", "dawg_mentality",
  "nba_head", "hoopdreams23", "ballislife_x", "cageside_gm", "statline",
];

const GM_TITLES = [
  "ROOKIE GM", "SCOUT", "ANALYST", "FLOOR GENERAL", null, null,
  "BALLER", null, "HOOPER", null, "VETERAN", null, null,
  "FRANCHISE PLAYER", null, "RISING STAR", null, null,
];

/** Simple LCG for deterministic results per date. */
function makeLcg(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

export interface SyntheticEntry {
  userId: string;
  displayName: string;
  avatarUrl: null;
  gmTitle: string | null;
  avgRating: number;
  seriesResult: string;
  userWon: true;
  gameId: string;
  synthetic: true;
}

/**
 * Generate N synthetic leaderboard entries for a given dateLabel (e.g. "2026-11-12").
 * Each entry has a deterministic name, rating, and series result.
 */
/** Synthetic entry for weekly challenge standings. */
export interface SyntheticChallengeEntry {
  user_id: string;
  display_name: string;
  avatar_url: null;
  series_result: string;
  user_won: boolean;
  margin: number;
  team_rating: number;
  cpu_rating: number;
  attempts: number;
  tries_to_best: number;
  played_at: string;
  gm_title: string | null;
  synthetic: true;
}

/**
 * Generate N synthetic weekly challenge entries for a given week label (e.g. "2026-W46").
 */
export function generateSyntheticChallengeEntries(weekLabel: string, count: number): SyntheticChallengeEntry[] {
  let seed = 0;
  for (let i = 0; i < weekLabel.length; i++) {
    seed = (seed * 37 + weekLabel.charCodeAt(i)) & 0x7fffffff;
  }
  const rng = makeLcg(seed);

  const entries: SyntheticChallengeEntry[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < count; i++) {
    let name: string;
    let attempts = 0;
    do {
      name = NICKNAMES[Math.floor(rng() * NICKNAMES.length)];
      attempts++;
    } while (usedNames.has(name) && attempts < 20);
    usedNames.add(name);

    const won = rng() > 0.3; // 70% win rate
    const teamRating = won ? 78 + rng() * 14 : 72 + rng() * 12;
    const cpuRating = 78 + rng() * 10;
    const losses = won ? Math.floor(rng() * 4) : 4;
    const wins = won ? 4 : Math.floor(rng() * 4);
    const seriesResult = `${Math.max(wins, losses)}-${Math.min(wins, losses)}`;
    const margin = teamRating - cpuRating;
    const gmTitle = GM_TITLES[Math.floor(rng() * GM_TITLES.length)];
    const triesToBest = 1 + Math.floor(rng() * 3);

    entries.push({
      user_id: `synth-${weekLabel}-${i}`,
      display_name: name,
      avatar_url: null,
      series_result: seriesResult,
      user_won: won,
      margin: +margin.toFixed(1),
      team_rating: +teamRating.toFixed(1),
      cpu_rating: +cpuRating.toFixed(1),
      attempts: triesToBest,
      tries_to_best: triesToBest,
      played_at: new Date().toISOString(),
      gm_title: gmTitle,
      synthetic: true,
    });
  }

  // Sort: wins first, then by team rating desc
  entries.sort((a, b) => {
    if (a.user_won !== b.user_won) return a.user_won ? -1 : 1;
    return b.team_rating - a.team_rating;
  });
  return entries;
}

export function generateSyntheticEntries(dateLabel: string, count: number): SyntheticEntry[] {
  // Seed from date string
  let seed = 0;
  for (let i = 0; i < dateLabel.length; i++) {
    seed = (seed * 31 + dateLabel.charCodeAt(i)) & 0x7fffffff;
  }
  const rng = makeLcg(seed);

  const entries: SyntheticEntry[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < count; i++) {
    // Pick a unique nickname
    let name: string;
    let attempts = 0;
    do {
      name = NICKNAMES[Math.floor(rng() * NICKNAMES.length)];
      attempts++;
    } while (usedNames.has(name) && attempts < 20);
    usedNames.add(name);

    // Rating between 78 and 93 (realistic for a winning team)
    const avgRating = 78 + rng() * 15;

    // Series result: always a win (4-0 to 4-3)
    const losses = Math.floor(rng() * 4); // 0-3 losses
    const seriesResult = `4-${losses}`;

    const gmTitle = GM_TITLES[Math.floor(rng() * GM_TITLES.length)];

    entries.push({
      userId: `synth-${dateLabel}-${i}`,
      displayName: name,
      avatarUrl: null,
      gmTitle,
      avgRating: +avgRating.toFixed(1),
      seriesResult,
      userWon: true,
      gameId: `synth-${dateLabel}-${i}`,
      synthetic: true,
    });
  }

  // Sort by rating descending (like real entries)
  entries.sort((a, b) => b.avgRating - a.avgRating);
  return entries;
}
