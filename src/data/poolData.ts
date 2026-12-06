/**
 * The pool data in the browser: public/data/pools-<hash>.json, fetched once on
 * the pages that need players (<PoolDataGate>) and kept by the browser, then
 * handed to the game rules (src/domain/players/poolData).
 */
import { setPoolData, setPoolDataFallback, poolDataLoaded } from "@/domain/players/poolData";
import { POOL_DATA_URL } from "@/domain/players/poolIndex.generated";

let pending: Promise<void> | null = null;

/** Fetches the pool data (once) and hands it over. */
export function loadPoolData(): Promise<void> {
  if (poolDataLoaded()) return Promise.resolve();
  pending ??= fetch(POOL_DATA_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`The player pools didn't load (${res.status}).`);
      return res.text();
    })
    .then(setPoolData)
    .catch((err: unknown) => {
      pending = null; // so the next page can try again
      throw err;
    });
  return pending;
}

/**
 * The fallback when a page asks for players before the file has arrived: a
 * synchronous fetch. It holds the page while it loads, so pages that need
 * players wait in <PoolDataGate> instead; in development it says which page didn't.
 */
function fetchNow(): string {
  if (process.env.NODE_ENV !== "production") {
    console.warn(
      `[pool data] ${window.location.pathname} used players before the data loaded: wrap it in <PoolDataGate>.`,
    );
  }
  const req = new XMLHttpRequest();
  req.open("GET", POOL_DATA_URL, false);
  req.send();
  if (req.status !== 200) throw new Error(`The player pools didn't load (${req.status}).`);
  return req.responseText;
}

if (typeof window !== "undefined") setPoolDataFallback(fetchNow);
