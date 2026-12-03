/**
 * Big, well-known pools, written out rather than computed, for anything that
 * picks a pool from a seed and has to keep picking the same one (a week's
 * Mode of the Week, a day's Beat the Number). Computing the list from every
 * pool would change those picks whenever a pool is added. Every one has 26+
 * players. Add to the end only, and only on a day nothing is under way.
 */
export const STABLE_POOLS = [
  ...["modern-day", "highlight-reel", "trash-talkers", "athletic-freaks", "two-way", "floor-raisers"],
  ...["all-stars", "hall-of-fame", "nba-75", "team-usa", "international", "mvps", "all-nba", "all-defense"],
  ...["champions", "no-rings", "dynasty", "2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars"],
  ...["1980s-stars", "1970s-stars", "jordan-era", "spacing-era", "showtime-era", "physical-era"],
  ...["espn-100", "slam-75", "sharpshooters", "defenders", "number-one-picks"],
];
