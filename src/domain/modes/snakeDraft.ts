/**
 * Snake Draft: no money. Twelve players on the board, a coin flip for the
 * first pick, then picks go 1-2-2-2-2-1 (A B B A A B B A A B) until each
 * side has five. The two left over sit out. Then a normal best-of-7.
 *
 * The picks run on the draft's nomination turns (src/domain/draft/draft):
 * picking a player takes him there and then.
 */
import { startNomination, type DraftState } from "@/domain/draft/draft";
import { random } from "@/domain/rng";
import type { Player, Side } from "@/domain/types";

/** Players on a Snake Draft board: ten get picked, two are left over. */
export const SNAKE_POOL_SIZE = 12;
/** Picks each side makes. */
export const SNAKE_PICKS_EACH = 5;

/** Every pick's side in turn, `first` picking first: A B B A A B B A A B. */
export function snakeOrder(first: Side): Side[] {
  const second: Side = first === "user" ? "cpu" : "user";
  return Array.from({ length: SNAKE_PICKS_EACH * 2 }, (_, i) => (Math.floor((i + 1) / 2) % 2 === 0 ? first : second));
}

/**
 * A snake board from a drawn pool (the usual balanced ten) and the rest of the
 * category: two more players, never a second season of a man already on it.
 * Must run inside a seed.
 */
export function snakeBoard(drawn: Player[], category: Player[]): Player[] {
  const names = new Set(drawn.map((p) => p.name));
  const rest = category.filter((p) => !names.has(p.name));
  const extra: Player[] = [];
  for (let i = 0; extra.length < SNAKE_POOL_SIZE - drawn.length && rest.length > 0; i++) {
    const [p] = rest.splice(Math.floor(random(`snake-extra:${i}`) * rest.length), 1);
    if (!extra.some((e) => e.name === p.name)) extra.push(p);
  }
  return [...drawn, ...extra];
}

/** Turns a fresh draft into a Snake Draft with `first` on the clock. No money changes hands. */
export function startSnakeDraft(state: DraftState, first: Side): DraftState {
  return {
    ...startNomination(state, first),
    userBudget: 0,
    cpuBudget: 0,
    snake: { order: snakeOrder(first) },
  };
}

/** Whose pick it is (null once the draft's done). */
export function snakeOnClock(state: DraftState): Side | null {
  return state.snake && state.phase === "nominating" ? (state.nomination?.next ?? null) : null;
}

/** Picks made so far, in order. */
export function snakePicks(state: DraftState): { side: Side; player: Player }[] {
  return state.history.filter((h) => h.winner).map((h) => ({ side: h.winner as Side, player: h.player }));
}
