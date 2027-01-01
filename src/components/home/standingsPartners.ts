/** The home page's event cards, each with a Standings (or Your team) button. */
export type HomeBoard = "daily" | "mode" | "weekly" | "franchise";

/**
 * Which card's standings open with which, when the cards sit two to a row:
 * the cards shown, in grid order, pair off first with second, third with
 * fourth. A card left alone at the end of an odd count has no partner.
 * Stacked on a phone each card opens on its own, so this is for wide screens only.
 */
export function standingsPartners(shown: readonly HomeBoard[]): Partial<Record<HomeBoard, HomeBoard>> {
  const partners: Partial<Record<HomeBoard, HomeBoard>> = {};
  for (let i = 0; i + 1 < shown.length; i += 2) {
    partners[shown[i]] = shown[i + 1];
    partners[shown[i + 1]] = shown[i];
  }
  return partners;
}
