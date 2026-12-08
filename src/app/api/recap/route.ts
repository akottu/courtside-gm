import { NextResponse } from "next/server";
import { buildPrompt as buildSeriesPrompt, SYSTEM_VS_CPU, writeRecap, type RecapPlayer } from "@/server/recapAI";
import { RECAP_FORMATS, type RecapBoxLine } from "@/domain/recap/recapShared";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

// The Anthropic SDK needs Node APIs, and the key must never reach the browser,
// so this stays a server-side Node route. It is the one piece of the game that
// isn't client-side — the game logic itself is untouched.
export const runtime = "nodejs";

// This route spends money and is publicly reachable, so the payload is
// validated to a fixed shape and callers are capped to a burst per minute.
// A real series takes minutes to draft and play, so a handful per minute and
// a few dozen per day is generous for a person and a hard ceiling for a script.
// These counters live in one serverless instance's memory, so they are a
// brake, not a guarantee: the account-level spend limit in the Anthropic
// Console is the real backstop.
const RATE_LIMIT_PER_MINUTE = 4;
const RATE_LIMIT_PER_DAY = 40;
const RATE_WINDOW_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const hits = new Map<string, number[]>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < DAY_MS);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    // Bound the map: drop keys with nothing left inside the day.
    for (const [k, v] of Array.from(hits.entries())) {
      if (v.every((t) => now - t >= DAY_MS)) hits.delete(k);
    }
  }
  const lastMinute = recent.filter((t) => now - t < RATE_WINDOW_MS).length;
  return lastMinute > RATE_LIMIT_PER_MINUTE || recent.length > RATE_LIMIT_PER_DAY;
}

interface RecapGame {
  game: number;
  userScore: number;
  cpuScore: number;
}

interface RecapRequest {
  category: string;
  userRoster: RecapPlayer[];
  cpuRoster: RecapPlayer[];
  games: RecapGame[];
  userWins: number;
  cpuWins: number;
  userAvg: number;
  cpuAvg: number;
  box?: { user: RecapBoxLine[]; cpu: RecapBoxLine[] };
}

/** Standard 5, Blacktop 3, Full GM 13. */
const ROSTER_SIZES = new Set(Object.values(RECAP_FORMATS).map((f) => f.size));
const MAX_GAMES = 7;

function str(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  return trimmed.length === 0 || trimmed.length > max ? null : trimmed;
}

function num(v: unknown, min: number, max: number): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return v < min || v > max ? null : v;
}

function parsePlayer(v: unknown): RecapPlayer | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Record<string, unknown>;
  const name = str(r.name, 60);
  const positionAssigned = str(r.positionAssigned, 5);
  const positions = str(r.positions, 20);
  const rating = num(r.rating, 0, 100);
  const effectiveRating = num(r.effectiveRating, 0, 100);
  const paid = num(r.paid, 0, 100);
  if (name === null || positionAssigned === null || positions === null) return null;
  if (rating === null || effectiveRating === null || paid === null) return null;
  return {
    name,
    positionAssigned,
    positions,
    rating,
    effectiveRating,
    paid,
    ...(r.picked === true ? { picked: true } : {}),
  };
}

function parseRoster(v: unknown): RecapPlayer[] | null {
  if (!Array.isArray(v) || !ROSTER_SIZES.has(v.length)) return null;
  const out: RecapPlayer[] = [];
  for (const entry of v) {
    const player = parsePlayer(entry);
    if (!player) return null;
    out.push(player);
  }
  return out;
}

function parseRequest(v: unknown): RecapRequest | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Record<string, unknown>;

  const category = str(r.category, 40);
  const userRoster = parseRoster(r.userRoster);
  const cpuRoster = parseRoster(r.cpuRoster);
  const userWins = num(r.userWins, 0, 4);
  const cpuWins = num(r.cpuWins, 0, 4);
  const userAvg = num(r.userAvg, 0, 100);
  const cpuAvg = num(r.cpuAvg, 0, 100);
  if (category === null || !userRoster || !cpuRoster || userRoster.length !== cpuRoster.length) return null;
  if (userWins === null || cpuWins === null || userAvg === null || cpuAvg === null) return null;
  if (!Array.isArray(r.games) || r.games.length === 0 || r.games.length > MAX_GAMES) return null;

  const games: RecapGame[] = [];
  for (const entry of r.games) {
    if (typeof entry !== "object" || entry === null) return null;
    const g = entry as Record<string, unknown>;
    const game = num(g.game, 1, MAX_GAMES);
    const userScore = num(g.userScore, 0, 300);
    const cpuScore = num(g.cpuScore, 0, 300);
    if (game === null || userScore === null || cpuScore === null) return null;
    games.push({ game, userScore, cpuScore });
  }

  const box = parseBox(r.box, userRoster.length);
  return { category, userRoster, cpuRoster, games, userWins, cpuWins, userAvg, cpuAvg, ...(box ? { box } : {}) };
}

function parseBoxLines(v: unknown, size: number): RecapBoxLine[] | null {
  if (!Array.isArray(v) || v.length > size) return null;
  const out: RecapBoxLine[] = [];
  for (const entry of v) {
    if (typeof entry !== "object" || entry === null) return null;
    const l = entry as Record<string, unknown>;
    const name = str(l.name, 60);
    const pts = num(l.pts, 0, 200);
    const reb = num(l.reb, 0, 100);
    const ast = num(l.ast, 0, 100);
    if (name === null || pts === null || reb === null || ast === null) return null;
    out.push({ name, pts, reb, ast });
  }
  return out;
}

/** The optional single-game box score; a malformed one is dropped, not fatal. */
function parseBox(v: unknown, size: number): RecapRequest["box"] | null {
  if (typeof v !== "object" || v === null) return null;
  const b = v as Record<string, unknown>;
  const user = parseBoxLines(b.user, size);
  const cpu = parseBoxLines(b.cpu, size);
  return user && cpu ? { user, cpu } : null;
}

function buildPrompt(req: RecapRequest): string {
  return buildSeriesPrompt({
    category: req.category,
    a: { label: "user", roster: req.userRoster, avg: req.userAvg },
    b: { label: "CPU", roster: req.cpuRoster, avg: req.cpuAvg },
    games: req.games.map((g) => ({ game: g.game, a: g.userScore, b: g.cpuScore })),
    aWins: req.userWins,
    bWins: req.cpuWins,
    ...(req.box ? { box: { a: req.box.user, b: req.box.cpu } } : {}),
  });
}

export async function POST(request: Request) {
  // Validated before anything else so the endpoint behaves the same way
  // whether or not a key is configured — a malformed request is always a 400.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ recap: null }, { status: 400 });
  }

  const parsed = parseRequest(body);
  if (!parsed) return NextResponse.json({ recap: null }, { status: 400 });

  // No key configured is the normal case: writeRecap returns null and the
  // client keeps its template recap.
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ recap: null });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) return NextResponse.json({ recap: null });

  const recap = await writeRecap(SYSTEM_VS_CPU, buildPrompt(parsed), "recap");
  return NextResponse.json({ recap });
}
