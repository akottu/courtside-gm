/**
 * Every pool, grouped by type, in display order. The one list behind both the
 * vs CPU pool browser and the profile's Pools tab, so a new pool shows up in
 * both. Add new pools here.
 */
export const POOL_GROUPS: { label: string; pools: string[] }[] = [
  {
    label: "Starter",
    pools: ["modern-day", "fan-favorites", "highlight-reel", "clutch", "trash-talkers", "athletic-freaks"],
  },
  {
    label: "Accolades",
    pools: ["all-stars", "hall-of-fame", "nba-75", "team-usa", "international", "retired-jerseys"],
  },
  {
    label: "Awards",
    pools: ["mvps", "all-nba", "all-defense", "roty", "dpoy", "scoring-champs"],
  },
  {
    label: "Rings",
    pools: ["champions", "no-rings", "dynasty", "three-peat", "finals-mvps", "six-plus-rings"],
  },
  {
    label: "By Era",
    pools: [
      "2020s-stars",
      "2010s-stars",
      "2000s-stars",
      "1990s-stars",
      "1980s-stars",
      "1970s-stars",
      "1960s-stars",
      "pre-merger",
      "jordan-era",
      "spacing-era",
      "showtime-era",
      "physical-era",
    ],
  },
  {
    label: "Team Legends",
    pools: [
      "lakers-legends",
      "celtics-legends",
      "bulls-legends",
      "warriors-legends",
      "knicks-legends",
      "heat-legends",
      "sixers-legends",
      "rockets-legends",
      "suns-legends",
      "mavs-legends",
      "spurs-legends",
      "bucks-legends",
    ],
  },
  {
    label: "Positions",
    pools: [
      "pg-only",
      "sg-only",
      "sf-only",
      "pf-only",
      "c-only",
      "sixth-men",
      "guards-only",
      "wings",
      "big-men",
      "sharpshooters",
      "defenders",
      "versatile",
    ],
  },
  {
    label: "Career Paths",
    pools: ["journeymen", "one-team", "second-rounders", "undrafted", "number-one-picks", "second-act"],
  },
  {
    label: "Jersey Numbers",
    pools: [
      "jersey-0",
      "jersey-1",
      "jersey-3",
      "jersey-5",
      "jersey-7",
      "jersey-11",
      "jersey-13",
      "jersey-21",
      "jersey-23",
      "jersey-24",
      "jersey-33",
      "jersey-34",
    ],
  },
  {
    label: "Analyst Lists",
    pools: [
      "nick-wright-50",
      "simmons-pyramid",
      "espn-100",
      "ringer-top-40",
      "backpicks-goat",
      "hoopshype-25",
      "slam-75",
      "cbs-50",
      "athletic-75",
      "br-50",
      "fox-50",
      "statmuse-40",
    ],
  },
  {
    label: "Rivalries",
    pools: [
      "lakers-vs-celtics",
      "bulls-vs-pistons",
      "heat-vs-knicks",
      "warriors-vs-cavaliers",
      "spurs-vs-lakers",
      "celtics-vs-sixers",
    ],
  },
  {
    label: "Movies",
    pools: ["space-jam", "space-jam-2", "uncle-drew", "like-mike", "hustle", "blue-chips"],
  },
  {
    label: "Entertainment",
    pools: ["the-analysts", "sneaker-icons", "players-who-rap"],
  },
  {
    label: "Showcase",
    pools: ["dunk-contest", "2k-covers"],
  },
  {
    label: "Family",
    pools: ["nba-brothers", "nba-dads-and-sons"],
  },
  {
    label: "Fun",
    pools: ["left-handed", "under-six-feet", "one-and-done"],
  },
  {
    label: "Fictional",
    pools: ["fictional-legends", "rappers"],
  },
  {
    label: "Ultimate",
    pools: ["fifty-forty-ninety", "two-way", "floor-raisers", "goat-debate", "all-decades", "legends"],
  },
];
