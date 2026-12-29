/**
 * The five jerseys on the site's link preview (app/og/home): a starting five of household names, new each day.
 * Each is a real locker jersey (its era's colors and lettering) in its home, road or alternate look, from five
 * different teams; at most one is white or near it, and no two are the same color, so the five read as five.
 */
import { GRADIENT, jerseyKit, type JerseyKit } from "@/domain/progression/jerseyKits";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";
import { random, withSeed } from "@/domain/rng";

/** How many jerseys the preview shows. */
export const PREVIEW_JERSEY_COUNT = 5;

/** The middle jersey, the biggest: the most famous names. */
const MARQUEE = ["1", "6", "7", "12", "2", "11", "17", "3-bucks-33", "10", "13", "4", "2-lakers-23"];
/** Everyone else who can stand beside them: locker jersey keys (players/jerseyCatalog) of household names. */
const BENCH = [
  "12-lakers-8",
  "2-heat-6",
  "11-magic-32",
  "3",
  "4-76ers-13",
  "5",
  "25",
  "25-nets-32",
  "33",
  "18",
  "19",
  "19-celtics-5",
  "21-suns-34",
  "22",
  "23",
  "30",
  "24",
  "16",
  "16-warriors-35",
  "9",
  "20",
  "28",
  "34",
  "37",
  "29",
  "93-jazz-7",
  "38",
  "58",
  "55",
  "8",
  "56",
  "42-raptors-2",
  "26",
  "48",
  "59",
  "183-pistons-10",
  "15",
  "14",
  "60",
  "41",
  "44",
  "162",
  "36",
  "49",
  "76",
  "75",
  "27",
  "43",
];

export interface PreviewJersey {
  readonly key: string;
  readonly kit: JerseyKit;
  readonly number: string;
}

const BY_KEY = new Map(JERSEYS.map((j) => [j.key, j]));

/** A jersey's body as one color (a gradient's first stop). */
const bodyOf = (kit: JerseyKit) => (kit.body === GRADIENT ? (kit.gradient?.[0] ?? "#111111") : kit.body);
/**
 * A body's color family: white, gray or black for the colorless ones, else its hue's (red, orange, gold, green,
 * teal, blue, purple, pink). No two of the five share one, so no two look alike and only one is white.
 */
export function colorFamily(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * light - 1));
  if (sat < 0.18 || max - min < 0.08) return light > 0.82 ? "white" : light < 0.22 ? "black" : "gray";
  if (light > 0.9) return "white";
  if (light < 0.12) return "black";
  const d = max - min;
  const h = ((max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  const bands: [number, string][] = [
    [15, "red"],
    [38, "orange"],
    [65, "gold"],
    [160, "green"],
    [195, "teal"],
    [255, "blue"],
    [300, "purple"],
    [340, "pink"],
    [360, "red"],
  ];
  return bands.find(([top]) => h < top)![1];
}

/**
 * The day's five, the marquee name first (the card puts it in the middle). `day` is the Eastern date
 * (progression/missions currentDay), so everyone sharing the link that day sees the same five.
 */
export function previewJerseys(day: string): PreviewJersey[] {
  return withSeed(`preview-jerseys:${day}`, () => {
    const order = (keys: readonly string[], stream: string) =>
      keys
        .map((key) => ({ key, r: random(`${stream}:${key}`) }))
        .sort((a, b) => a.r - b.r)
        .map((x) => x.key);
    const picked: PreviewJersey[] = [];
    const players = new Set<number>();
    const teams = new Set<string>();
    for (const key of [...order(MARQUEE, "marquee"), ...order(BENCH, "bench")]) {
      if (picked.length === PREVIEW_JERSEY_COUNT) break;
      // Only one marquee name: the rest come from the bench.
      if (picked.length > 0 && MARQUEE.includes(key) && picked.some((p) => MARQUEE.includes(p.key))) continue;
      const j = BY_KEY.get(key);
      if (!j || players.has(j.playerId) || teams.has(j.team)) continue;
      // Home, road or alternate, whichever first fits beside the jerseys already picked.
      const tiers = order(["1", "2", "3"], `tier:${key}`).map(Number) as (1 | 2 | 3)[];
      for (const tier of tiers) {
        const kit = jerseyKit(key, tier);
        if (!kit) continue;
        const family = colorFamily(bodyOf(kit));
        if (picked.some((p) => colorFamily(bodyOf(p.kit)) === family)) continue;
        picked.push({ key, kit, number: j.doubleZero ? "00" : String(j.number) });
        players.add(j.playerId);
        teams.add(j.team);
        break;
      }
    }
    return picked;
  });
}
