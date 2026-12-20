/**
 * The pages a game against the CPU is played on. While a game is unfinished,
 * opening any other of these shows "Finish your game first"
 * (src/components/play/ActiveGameGate). Daily puzzles, Franchise of the Month
 * and matches you're already in aren't here: they stay open.
 */
export const CPU_GAME_PATHS: ReadonlySet<string> = new Set([
  "/draft",
  "/bidding-war",
  "/blacktop",
  "/cinderella",
  "/deficit",
  "/downhill",
  "/falling-price",
  "/full-gm",
  "/gauntlet",
  "/luxury-tax",
  "/locker-room",
  "/mystery",
  "/nomination",
  "/one-man-show",
  "/give-and-take",
  "/package-deal",
  "/pick-auction",
  "/playoff-run",
  "/second-price",
  "/snake-draft",
  "/steal",
  "/stock-market",
  "/sunk-cost",
  "/survivor",
  "/x-factor",
]);
