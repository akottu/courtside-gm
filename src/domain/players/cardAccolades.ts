import type { Player } from "@/domain/types";

/** Long award names, shortened the way fans say them, wherever a card shows them (a count in front stays: "2x"). */
const SHORT: [RegExp, string][] = [
  [/^Rookie of the Year$/, "ROTY"],
  [/^Sixth Man of the Year$/, "6MOY"],
  [/^Most Improved( Player)?$/, "MIP"],
  [/^Defensive Player of the Year$/, "DPOY"],
  [/^Most Valuable Player$/, "MVP"],
  [/^(Slam )?Dunk Champion$/, "Dunk Champ"],
  [/^3-Point Champion$/, "3PT Champ"],
  [/^All-(NBA|ABA|Defense) First Team$/, "All-$1 1st"],
  [/^All-(NBA|ABA|Defense) Second Team$/, "All-$1 2nd"],
  [/^All-(NBA|ABA|Defense) Third Team$/, "All-$1 3rd"],
];

/** An award as a card shows it: "Rookie of the Year" is "ROTY", "2x Sixth Man of the Year" is "2x 6MOY". */
export function shortAccolade(accolade: string): string {
  const count = /^\d+x /.exec(accolade)?.[0] ?? "";
  const name = accolade.slice(count.length);
  for (const [long, short] of SHORT) if (long.test(name)) return count + name.replace(long, short);
  return accolade;
}

/**
 * What a card shows for a player's honours. A season version ("1980 Kareem
 * Abdul-Jabbar") shows what he won that season as chips ("Champion", "MVP",
 * "All-NBA 1st"), with his career up to then underneath ("By 1980: 6x MVP ·
 * 2x Champion · Finals MVP"); a player without a season shows his career.
 */
export function cardAccolades(p: Pick<Player, "season" | "accolades" | "seasonAccolades">): {
  chips: string[];
  /** The career-so-far line, or null when there's nothing to say or no season. */
  byThen: string | null;
} {
  if (p.season === undefined) return { chips: p.accolades.map(shortAccolade), byThen: null };
  const chips = (p.seasonAccolades ?? []).map(shortAccolade);
  const career = p.accolades.map(shortAccolade);
  // Nothing to add when his career so far is just this season (each once, all among the chips).
  const onlyThisSeason = career.every((a) => !/^\d+x /.test(a) && chips.some((c) => c === a || c.startsWith(`${a} `)));
  return {
    chips,
    byThen: career.length > 0 && !onlyThisSeason ? `By ${p.season}: ${career.join(" · ")}` : null,
  };
}
