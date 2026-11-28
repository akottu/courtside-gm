/**
 * X-Factor series for every 1v1 mode, using each mode's own strength formula
 * and game sim (src/domain/modes/xfactor has the traits). Called instead of the mode's
 * plain series sim whenever a draft has X-Factor on.
 */
import { blacktopPenalty, blacktopSpread, blacktopTeamStrength, simulateBlacktopGame } from "./blacktop";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { rulesOf, type DraftState } from "@/domain/draft/draft";
import {
  facilityFor,
  gmPenalty,
  gmSpread,
  gmTeamStrength,
  simulateGmGame,
  type GmSeriesResult,
  designateStars,
} from "./fullGm";
import { luckWinProbability, standardSpread } from "@/domain/simulation/luck";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { random, restartStreams } from "@/domain/rng";
import { luckyStrengths, simulateGame, teamStrength, type SeriesResult } from "@/domain/simulation/simulation";
import { playXFactorSeries } from "./xfactor";

/** The series for a finished X-Factor draft. Must run inside the draft's seed. */
export function xfactorSeries(state: DraftState, prefix: string): SeriesResult {
  const rules = rulesOf(state).id;
  const budget = state.economyBudget ?? 25;
  const moneyLeft = { user: state.userBudget, cpu: state.cpuBudget };

  if (rules === "blacktop") {
    restartStreams(`${prefix}:`);
    const spread = blacktopSpread(state.userRoster, state.cpuRoster);
    // One game: the winner is drawn with the series odds for that night's strengths.
    const { games, events } = playXFactorSeries({
      state,
      prefix,
      toWin: 1,
      budget,
      moneyLeft,
      outOfPosition: (e, i) => blacktopPenalty(e.player.positions, i) > 0,
      strength: (roster) => blacktopTeamStrength(roster, state.category),
      playGame: (us, cs, game) => {
        const userWin = random(`${prefix}:winner`) < luckWinProbability(us - cs, spread);
        let r = simulateBlacktopGame(us, cs, game, prefix);
        if (r.userWin !== userWin) r = { ...r, userScore: r.cpuScore, cpuScore: r.userScore, userWin };
        return { ...r, userHomeCourt: false };
      },
    });
    const won = games[0].userWin;
    return { games, userWins: won ? 1 : 0, cpuWins: won ? 0 : 1, winner: won ? "user" : "cpu", xfactor: events };
  }

  if (rules === "full-gm") {
    restartStreams(`${prefix}:`);
    const spread = gmSpread(state.userRoster, state.cpuRoster);
    const { games, events } = playXFactorSeries({
      state,
      prefix,
      toWin: 4,
      budget,
      moneyLeft,
      outOfPosition: (e, i) => gmPenalty(e.player.positions, i) > 0,
      strength: (roster, side) => gmTeamStrength(roster, state.category) + facilityFor(moneyLeft[side]).bonus,
      playGame: (us, cs, game) => simulateGmGame(...luckyStrengths(us, cs, spread), game, prefix),
    });
    const userWins = games.filter((g) => g.userWin).length;
    const result: GmSeriesResult & { xfactor: typeof events } = {
      games,
      userWins,
      cpuWins: games.length - userWins,
      winner: userWins === 4 ? "user" : "cpu",
      userStars: designateStars(state.userRoster),
      cpuStars: designateStars(state.cpuRoster),
      xfactor: events,
    };
    return result;
  }

  restartStreams(`${prefix}:`);
  const spread = standardSpread(state.userRoster, state.cpuRoster);
  const { games, events } = playXFactorSeries({
    state,
    prefix,
    toWin: 4,
    budget,
    moneyLeft,
    outOfPosition: (e, i) => penaltyForSlot(e.player.positions, i) > 0,
    strength: (roster) => teamStrength(roster) + chemistryBoost(roster, state.category),
    playGame: (us, cs, game) => simulateGame(...luckyStrengths(us, cs, spread), game, prefix),
  });
  const userWins = games.filter((g) => g.userWin).length;
  return {
    games,
    userWins,
    cpuWins: games.length - userWins,
    winner: userWins === 4 ? "user" : "cpu",
    xfactor: events,
  };
}
