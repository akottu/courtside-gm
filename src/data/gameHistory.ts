import type { SupabaseClient } from "@supabase/supabase-js";
import { GAME_CACHE_FULL_REFRESH_MS, mergeNewerGames, type GameRecord } from "@/domain/gameRecord";
import { fetchUserGames, GAME_HISTORY_FETCH_LIMIT } from "./gameRecords";

/**
 * A player's game history (fetchUserGames) kept in this browser, so a page
 * load downloads only the games played since the last one instead of the
 * whole history (up to 500 games, a few MB) every time. Supabase's free plan
 * allows 5 GB of downloads a month; these histories were most of it.
 *
 * Kept in IndexedDB (localStorage is too small), one entry per player, for
 * the signed-in GM and the last few profiles looked at. Downloaded whole again
 * once a week, in case a game changed or went away. Without IndexedDB (a
 * private window, an old browser) it simply downloads the history as before.
 */

const DB_NAME = "cgm-cache";
const STORE = "game-history";
/** Players whose histories are kept: the GM and the profiles last looked at. */
const KEEP = 12;
const RECENT_KEY = "cgm-game-history-recent";

interface CachedHistory {
  uid: string;
  games: GameRecord[];
  /** When it was last downloaded whole (ms). */
  fullAt: number;
}

let opened: Promise<IDBDatabase | null> | null = null;
function openDb(): Promise<IDBDatabase | null> {
  if (opened) return opened;
  opened = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "uid" });
      req.onsuccess = () => resolve(req.result);
      // No cache (blocked or private storage): every load downloads the history, as before.
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      // indexedDB can throw on access in some sandboxed frames: no cache.
      resolve(null);
    }
  });
  return opened;
}

function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) return resolve(null);
        try {
          const req = act(db.transaction(STORE, mode).objectStore(STORE));
          req.onsuccess = () => resolve(req.result);
          // A failed cache read or write only costs a full download.
          req.onerror = () => resolve(null);
        } catch {
          // Same: the cache is an optimisation, never required.
          resolve(null);
        }
      }),
  );
}

/** The players whose histories are kept, most recent first; drops the oldest past KEEP. */
function touch(uid: string): void {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list = (raw ? (JSON.parse(raw) as unknown) : []) as unknown[];
    const recent = [uid, ...list.filter((u): u is string => typeof u === "string" && u !== uid)];
    for (const old of recent.slice(KEEP)) void run("readwrite", (s) => s.delete(old));
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, KEEP)));
  } catch {
    // No localStorage: entries are just never pruned, which only costs disk space.
  }
}

/** One download at a time per player: the achievements and the profile page share it. */
const inFlight = new Map<string, Promise<{ ok: true; games: GameRecord[] } | { ok: false; error: string }>>();

/**
 * A player's latest games (up to GAME_HISTORY_FETCH_LIMIT), newest first, as
 * fetchUserGames returns them, but from this browser's copy plus whatever was
 * played since.
 */
export function loadUserGames(
  client: SupabaseClient,
  userId: string,
): Promise<{ ok: true; games: GameRecord[] } | { ok: false; error: string }> {
  const pending = inFlight.get(userId);
  if (pending) return pending;
  const p = (async () => {
    const cached = await run<CachedHistory | undefined>("readonly", (s) => s.get(userId));
    const usable = cached && Date.now() - cached.fullAt < GAME_CACHE_FULL_REFRESH_MS ? cached : null;
    const after = usable?.games[0]?.played_at;
    const fetched = await fetchUserGames(client, userId, after);
    if (!fetched.ok) return fetched;
    const games = usable ? mergeNewerGames(fetched.games, usable.games, GAME_HISTORY_FETCH_LIMIT) : fetched.games;
    const entry: CachedHistory = { uid: userId, games, fullAt: usable ? usable.fullAt : Date.now() };
    void run("readwrite", (s) => s.put(entry));
    touch(userId);
    return { ok: true as const, games };
  })().finally(() => inFlight.delete(userId));
  inFlight.set(userId, p);
  return p;
}
