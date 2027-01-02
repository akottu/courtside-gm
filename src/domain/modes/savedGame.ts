/**
 * Rebuilds a finished draft from a saved game row (public.games), so a saved
 * game can be shown with the exact recap screen players see right after the
 * draft (components/draft/ModeResults).
 *
 * Saved rows are self-contained snapshots and come in a few shapes:
 * - rosters: standard games store PG..C slots; Blacktop and Full GM store
 *   their own slots in order. Rosters are always full when saved, so array
 *   order is slot order.
 * - draft history: standard games store snake_case rounds (SavedDraftRound);
 *   alternative modes stored full engine history entries, and older mode
 *   rows a reduced { player, userBid, cpuBid, winner, paid } shape. All three
 *   are read here; anything unreadable is dropped rather than shown broken.
 * - series log: alternative modes saved none before this file existed, so
 *   their game-by-game scores may be missing.
 */
import playersData from "@/content/players.json";
import type { DraftState, HistoryEntry } from "@/domain/draft/draft";
import type { DraftRulesId } from "@/domain/draft/draftRules";
import type { GameRecord, SavedDraftRound, SavedRosterSlot, SavedSeriesGame } from "@/domain/gameRecord";
import type { Player, Roster, RosterEntry, Side } from "@/domain/types";
import { gameMode } from "./modes";
import { modeEngine } from "./modeEngines";

const PLAYERS = new Map((playersData as Player[]).map((p) => [p.id, p]));
const STANDARD_SLOTS = ["PG", "SG", "SF", "PF", "C"];

export interface RebuiltGame {
  draft: DraftState;
  series: {
    games: { game: number; userScore: number; cpuScore: number; userWin: boolean; userHomeCourt?: boolean }[];
    userWins: number;
    cpuWins: number;
    winner: Side;
  };
  userStrength: number;
  cpuStrength: number;
}

/**
 * The rules a saved game is read with: its mode's own (Blacktop's three, Full GM's thirteen), except a mode that
 * deals pairs (its own createDraft: Package Deal, Give and Take), saved as the five players they became, and any
 * mode that isn't a rated one (Standard's).
 */
export function rulesForMode(mode: string | undefined): DraftRulesId {
  const def = gameMode(mode ?? "standard");
  return modeEngine(def.id).createDraft ? "standard" : def.rules;
}

/**
 * A Player for a saved slot: the live player data for positions, era and
 * accolades, with the rating, team, number and season as they were in that game.
 */
export function playerFor(
  id: number,
  name: string,
  rating: number,
  team: string | null,
  number: number | null,
  fallbackPosition?: string,
  season?: number,
  positions?: string[],
  doubleZero?: boolean,
): Player {
  const live = PLAYERS.get(id);
  const teams = live ? (team ? [team, ...live.teams.filter((t) => t !== team)] : live.teams) : team ? [team] : [];
  return {
    id,
    name: name || live?.name || "Player",
    number: number ?? live?.number ?? 0,
    ...(doubleZero ? { doubleZero: true } : {}),
    positions:
      positions ??
      live?.positions ??
      (fallbackPosition && STANDARD_SLOTS.includes(fallbackPosition) ? [fallbackPosition] : []),
    era: live?.era ?? "",
    ...(season ? { season } : {}),
    teams,
    rating,
    accolades: live?.accolades ?? [],
    categories: live?.categories ?? [],
  };
}

type AnyRound = Partial<SavedDraftRound> & Partial<HistoryEntry> & { paid?: number };

function toHistory(rows: unknown[], rosterPlayers: Map<number, Player>): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  rows.forEach((raw, i) => {
    if (!raw || typeof raw !== "object") return;
    const r = raw as AnyRound;
    // Engine entries (and the older reduced mode rows) carry the player object.
    if (r.player && typeof r.player === "object" && typeof r.player.id === "number") {
      const player = rosterPlayers.get(r.player.id) ?? (r.player as Player);
      out.push({
        player,
        userBid: r.userBid ?? 0,
        cpuBid: r.cpuBid ?? 0,
        userPassed: Boolean(r.userPassed),
        cpuPassed: Boolean(r.cpuPassed),
        winner: r.winner ?? null,
        amountPaid: r.amountPaid ?? r.paid ?? 0,
        tie: Boolean(r.tie),
        coinFlip: Boolean(r.coinFlip),
        round: r.round ?? i + 1,
        autoAwarded: Boolean(r.autoAwarded),
      });
      return;
    }
    // Standard saved rounds.
    if (typeof r.player_id === "number") {
      const player =
        rosterPlayers.get(r.player_id) ??
        playerFor(r.player_id, r.player_name ?? "", PLAYERS.get(r.player_id)?.rating ?? 0, null, null);
      out.push({
        player,
        userBid: r.user_bid ?? 0,
        cpuBid: r.cpu_bid ?? 0,
        userPassed: Boolean(r.user_passed),
        cpuPassed: Boolean(r.cpu_passed),
        winner: r.winner ?? null,
        amountPaid: r.amount_paid ?? 0,
        tie: Boolean(r.tie),
        coinFlip: Boolean(r.coin_flip),
        round: r.round ?? i + 1,
        autoAwarded: Boolean(r.auto_awarded),
      });
    }
  });
  return out;
}

export function rebuildSavedGame(game: GameRecord): RebuiltGame {
  const rules = rulesForMode(game.mode);
  const slotPlayers = new Map<number, Player>();
  const slotFor = (s: SavedRosterSlot) => {
    const p = playerFor(
      s.player_id,
      s.name,
      s.rating,
      s.team,
      s.number,
      s.position_assigned,
      s.season,
      s.positions,
      s.double_zero,
    );
    slotPlayers.set(p.id, p);
    return p;
  };
  const userPlayers = (game.user_roster ?? []).map(slotFor);
  const cpuPlayers = (game.cpu_roster ?? []).map(slotFor);
  const history = toHistory(Array.isArray(game.draft_history) ? game.draft_history : [], slotPlayers);
  const roundFor = new Map(history.filter((h) => h.winner).map((h) => [h.player.id, h]));

  const toRoster = (slots: SavedRosterSlot[], players: Player[]): Roster =>
    slots.map((s, i): RosterEntry => {
      const h = roundFor.get(s.player_id);
      return {
        player: players[i],
        paid: s.bid_amount ?? h?.amountPaid ?? 0,
        userBid: h?.userBid ?? 0,
        cpuBid: h?.cpuBid ?? 0,
        ...(h?.autoAwarded ? { auto: true as const } : {}),
        ...(h?.userPassed ? { userPassed: true as const } : {}),
        ...(h?.cpuPassed ? { cpuPassed: true as const } : {}),
      };
    });

  const economyBudget = rules === "full-gm" ? 100 : rules === "blacktop" ? 15 : 25;
  const userRoster = toRoster(game.user_roster ?? [], userPlayers);
  const cpuRoster = toRoster(game.cpu_roster ?? [], cpuPlayers);
  // Full GM's money left sets each side's facilities. The row doesn't store it, but every
  // dollar a side spent is a player's price, so it's the budget less what the roster cost.
  const moneyLeft = (roster: Roster) =>
    rules === "full-gm" ? Math.max(0, economyBudget - roster.reduce((sum, e) => sum + (e?.paid ?? 0), 0)) : 0;

  const draft: DraftState = {
    category: game.category,
    pool: [],
    queue: [],
    currentPlayer: null,
    userBudget: moneyLeft(userRoster),
    cpuBudget: moneyLeft(cpuRoster),
    userRoster,
    cpuRoster,
    phase: "done",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    tieCounts: {},
    autoAward: null,
    history,
    humans: ["user"],
    pendingSide: null,
    difficulty: "starter",
    rules,
    economyBudget,
    // What the results screen shows differently: One-Man Show's ×2 star, Snake Draft's picks (no prices).
    ...modeEngine(gameMode(game.mode ?? "standard").id).resultsFlags?.(),
  };

  const log: SavedSeriesGame[] = Array.isArray(game.series_log) ? game.series_log : [];
  const games = log.map((g) => ({
    game: g.game,
    userScore: g.user_score,
    cpuScore: g.cpu_score,
    userWin: g.user_win,
    // Older rows may not say; leave it unknown rather than guess.
    ...(typeof g.user_home_court === "boolean" ? { userHomeCourt: g.user_home_court } : {}),
  }));
  const [hi = 0, lo = 0] = (game.series_result ?? "").split("-").map(Number);
  const userWins = games.length ? games.filter((g) => g.userWin).length : game.user_won ? hi : lo;
  const cpuWins = games.length ? games.filter((g) => !g.userWin).length : game.user_won ? lo : hi;

  return {
    draft,
    series: { games, userWins, cpuWins, winner: game.user_won ? "user" : "cpu" },
    userStrength: game.user_final_rating ?? game.user_avg_rating,
    cpuStrength: game.cpu_final_rating ?? game.cpu_avg_rating,
  };
}
