import type { Player } from "@/domain/types";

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
  if (p.season === undefined) return { chips: p.accolades, byThen: null };
  const chips = p.seasonAccolades ?? [];
  // Nothing to add when his career so far is just this season (each once, all among the chips).
  const onlyThisSeason = p.accolades.every(
    (a) => !/^\d+x /.test(a) && chips.some((c) => c === a || c.startsWith(`${a} `)),
  );
  return {
    chips,
    byThen: p.accolades.length > 0 && !onlyThisSeason ? `By ${p.season}: ${p.accolades.join(" · ")}` : null,
  };
}
