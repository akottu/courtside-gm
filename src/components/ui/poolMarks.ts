import type { IconName } from "./iconPaths";
import { THEMES } from "@/domain/progression/dailyThemes";

/**
 * Every pool's own mark, shown beside its name wherever the pool appears.
 * Team pools wear a crest in the team's colours, rivalries a crest split
 * between the two teams, jersey pools a numbered jersey, position pools
 * the position, and every other pool its own Material Symbol. No two pools
 * share a mark.
 */
export type PoolMark =
  | { kind: "crest"; colors: [string, string, string] }
  | { kind: "split"; left: [string, string, string]; right: [string, string, string] }
  | { kind: "jersey"; number: string }
  | { kind: "position"; text: string }
  | { kind: "icon"; icon: IconName };

type Colors = [string, string, string];

/** Main, second and trim colours for the teams the pools name. */
const TEAM_COLORS: Record<string, Colors> = {
  lakers: ["#552583", "#FDB927", "#FFFFFF"],
  celtics: ["#007A33", "#BA9653", "#FFFFFF"],
  bulls: ["#CE1141", "#000000", "#FFFFFF"],
  pistons: ["#1D42BA", "#C8102E", "#FFFFFF"],
  heat: ["#98002E", "#F9A01B", "#000000"],
  knicks: ["#006BB6", "#F58426", "#BEC0C2"],
  warriors: ["#1D428A", "#FFC72C", "#FFFFFF"],
  cavaliers: ["#860038", "#FDBB30", "#041E42"],
  spurs: ["#000000", "#C4CED4", "#FFFFFF"],
  sixers: ["#006BB6", "#ED174C", "#FFFFFF"],
  pacers: ["#002D62", "#FDBB30", "#BEC0C2"],
  kings: ["#5A2D81", "#63727A", "#FFFFFF"],
  suns: ["#1D1160", "#E56020", "#F9AD1B"],
  rockets: ["#CE1141", "#C4CED4", "#000000"],
};

const RIVALRIES: Record<string, [string, string]> = {
  "lakers-vs-celtics": ["lakers", "celtics"],
  "bulls-vs-pistons": ["bulls", "pistons"],
  "heat-vs-knicks": ["heat", "knicks"],
  "warriors-vs-cavaliers": ["warriors", "cavaliers"],
  "spurs-vs-lakers": ["spurs", "lakers"],
  "celtics-vs-sixers": ["celtics", "sixers"],
  "celtics-vs-pistons": ["celtics", "pistons"],
  "knicks-vs-pacers": ["knicks", "pacers"],
  "lakers-vs-kings": ["lakers", "kings"],
  "suns-vs-spurs": ["suns", "spurs"],
  "warriors-vs-rockets": ["warriors", "rockets"],
  "heat-vs-celtics": ["heat", "celtics"],
};

const POSITIONS: Record<string, string> = {
  "pg-only": "PG",
  "sg-only": "SG",
  "sf-only": "SF",
  "pf-only": "PF",
  "c-only": "C",
};

export const POOL_ICONS: Record<string, IconName> = {
  // Core
  legends: "hotel_class",
  "all-decades": "groups",
  "hall-of-fame": "museum",
  "all-stars": "star",
  "nba-75": "cake",
  "retired-jerseys": "checkroom",
  "modern-day": "update",
  // Accolades
  champions: "trophy",
  "no-rings": "heart_broken",
  dynasty: "crown",
  "three-peat": "counter_3",
  "finals-mvps": "workspace_premium",
  "six-plus-rings": "diamond",
  mvps: "military_tech",
  "all-nba": "verified",
  "all-defense": "security",
  roty: "fiber_new",
  dpoy: "front_hand",
  "scoring-champs": "scoreboard",
  // Style and story
  "fan-favorites": "favorite",
  "highlight-reel": "videocam",
  clutch: "timer",
  "trash-talkers": "record_voice_over",
  "athletic-freaks": "sprint",
  international: "public",
  "team-usa": "flag",
  "one-team": "loyalty",
  journeymen: "luggage",
  undrafted: "person_search",
  "second-act": "autorenew",
  "second-rounders": "counter_2",
  "number-one-picks": "counter_1",
  "goat-debate": "forum",
  "floor-raisers": "stairs",
  "two-way": "sync_alt",
  "fifty-forty-ninety": "percent",
  // Positions and builds
  "big-men": "height",
  "guards-only": "bolt",
  wings: "air",
  versatile: "all_inclusive",
  sharpshooters: "target",
  defenders: "shield",
  "sixth-men": "chair",
  // Eras
  "pre-merger": "tv",
  "1960s-stars": "history_edu",
  "1970s-stars": "nightlife",
  "1980s-stars": "music_note",
  "1990s-stars": "movie",
  "2000s-stars": "album",
  "2010s-stars": "mobile",
  "2020s-stars": "smart_display",
  "jordan-era": "flight_takeoff",
  "spacing-era": "open_with",
  "showtime-era": "theaters",
  "physical-era": "fitness_center",
  // Rankings
  "nick-wright-50": "campaign",
  "simmons-pyramid": "change_history",
  "espn-100": "live_tv",
  "ringer-top-40": "headphones",
  "backpicks-goat": "query_stats",
  "hoopshype-25": "rss_feed",
  "slam-75": "menu_book",
  "cbs-50": "connected_tv",
  "athletic-75": "newspaper",
  "br-50": "dynamic_feed",
  "fox-50": "cast",
  "statmuse-40": "analytics",
  // Screen
  "space-jam": "rocket_launch",
  "space-jam-2": "satellite_alt",
  "uncle-drew": "elderly",
  "like-mike": "flare",
  hustle: "directions_run",
  "blue-chips": "token",
  "fictional-legends": "auto_stories",
  // Culture
  "the-analysts": "mic",
  "sneaker-icons": "steps",
  "players-who-rap": "lyrics",
  rappers: "mic_external_on",
  "celebrity-mvps": "theater_comedy",
  "two-sport": "sports_baseball",
  "head-coaches": "sports",
  "player-coaches": "assignment_ind",
  big3: "looks_3",
  "front-office": "business_center",
  "dunk-contest": "keyboard_double_arrow_up",
  "2k-covers": "sports_esports",
  // Family and quirks
  "nba-brothers": "group",
  "nba-dads-and-sons": "family_restroom",
  "left-handed": "back_hand",
  "under-six-feet": "vertical_align_bottom",
  "one-and-done": "school",
  // Not a pool, but picked like one
  random: "casino",
};

export function poolMark(id: string): PoolMark {
  const theme = THEMES.find((t) => t.id === id);
  if (theme?.colors) return { kind: "crest", colors: theme.colors };
  const rivals = RIVALRIES[id];
  if (rivals) return { kind: "split", left: TEAM_COLORS[rivals[0]], right: TEAM_COLORS[rivals[1]] };
  const jersey = /^jersey-(\d+)$/.exec(id);
  if (jersey) return { kind: "jersey", number: jersey[1] };
  const position = POSITIONS[id];
  if (position) return { kind: "position", text: position };
  return { kind: "icon", icon: POOL_ICONS[id] ?? "sports_basketball" };
}
