import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

// The Anthropic SDK needs Node APIs, and the key must never reach the browser,
// so this stays a server-side Node route. It is the one piece of the game that
// isn't client-side — the game logic itself is untouched.
export const runtime = "nodejs";

// A one-paragraph recap from structured data doesn't need the top model; the
// mid tier writes it just as well for a fraction of the cost per game.
const MODEL = "claude-sonnet-5-5";
// A recap is a handful of sentences; this leaves headroom for brief thinking
// while capping the worst-case cost of any single call.
const MAX_TOKENS = 1500;
// The results screen shows the template recap immediately and swaps in the AI
// one if it arrives, so a slow call costs nothing but a missed upgrade.
const REQUEST_TIMEOUT_MS = 15_000;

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

interface RecapPlayer {
  name: string;
  positionAssigned: string;
  positions: string;
  rating: number;
  effectiveRating: number;
  paid: number;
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
}

const ROSTER_SIZE = 5;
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
  const positionAssigned = str(r.positionAssigned, 4);
  const positions = str(r.positions, 20);
  const rating = num(r.rating, 0, 100);
  const effectiveRating = num(r.effectiveRating, 0, 100);
  const paid = num(r.paid, 0, 100);
  if (name === null || positionAssigned === null || positions === null) return null;
  if (rating === null || effectiveRating === null || paid === null) return null;
  return { name, positionAssigned, positions, rating, effectiveRating, paid };
}

function parseRoster(v: unknown): RecapPlayer[] | null {
  if (!Array.isArray(v) || v.length !== ROSTER_SIZE) return null;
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
  if (category === null || !userRoster || !cpuRoster) return null;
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

  return { category, userRoster, cpuRoster, games, userWins, cpuWins, userAvg, cpuAvg };
}

function rosterLines(roster: RecapPlayer[]): string {
  return roster
    .map((p) => {
      const penalty = p.rating - p.effectiveRating;
      const outOfPosition =
        penalty > 0 ? ` — natural ${p.positions}, so playing ${p.positionAssigned} costs him ${penalty} (${p.effectiveRating} effective)` : "";
      return `- ${p.positionAssigned}: ${p.name}, rated ${p.rating}, bought for $${p.paid}${outOfPosition}`;
    })
    .join("\n");
}

function buildPrompt(req: RecapRequest): string {
  const winner = req.userWins > req.cpuWins ? "the user" : "the CPU";
  return [
    `Category: ${req.category}. Each side drafted five players with a $25 budget in a blind-bid auction, then played a best-of-seven series.`,
    "",
    `USER ROSTER (average effective rating ${req.userAvg.toFixed(1)}):`,
    rosterLines(req.userRoster),
    "",
    `CPU ROSTER (average effective rating ${req.cpuAvg.toFixed(1)}):`,
    rosterLines(req.cpuRoster),
    "",
    "SERIES:",
    ...req.games.map((g) => `- Game ${g.game}: user ${g.userScore}, CPU ${g.cpuScore}`),
    "",
    `${winner} won the series ${Math.max(req.userWins, req.cpuWins)}-${Math.min(req.userWins, req.cpuWins)}.`,
    "",
    "Write the recap.",
  ].join("\n");
}

const SYSTEM_PROMPT = [
  "You write short recaps of simulated basketball series for a drafting game.",
  "",
  "Rules:",
  "- 4 to 6 sentences, one paragraph, no headings, no bullet points, no preamble.",
  "- Address the player as 'you' and their opponent as 'the CPU'.",
  "- Explain WHY the series went the way it did: name the players who decided it, and call out any",
  "  player who was played out of position and what it cost.",
  "- Use the real scorelines and game numbers given. Never invent a statistic, award, or event that",
  "  isn't in the data — no made-up point totals, rebounds, or injuries.",
  "- Confident sportswriter voice. No emoji. Output only the recap text.",
].join("\n");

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

  const apiKey = process.env.ANTHROPIC_API_KEY;
  // No key configured is the normal case, not an error — the client falls back
  // to its own template recap and the player sees nothing unusual.
  if (!apiKey) return NextResponse.json({ recap: null });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) return NextResponse.json({ recap: null });

  try {
    const client = new Anthropic({ apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: 1 });
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      // A few sentences from structured data — low effort keeps it quick and
      // cheap. Thinking is left at the model default rather than disabled.
      output_config: { effort: "low" },
      // If a safety classifier declines, the API retries on another model in
      // the same call instead of returning nothing.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildPrompt(parsed) }],
    });

    if (response.stop_reason === "refusal") {
      console.warn("[recap] model declined the request:", response.stop_details);
      return NextResponse.json({ recap: null });
    }

    const recap = response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim();

    if (!recap) {
      console.warn("[recap] model returned no text; stop_reason:", response.stop_reason);
      return NextResponse.json({ recap: null });
    }
    return NextResponse.json({ recap });
  } catch (error) {
    // Rate limits, timeouts, exhausted credit, a bad key — all of it degrades
    // to the template recap. Logged here because the user never sees it, and a
    // silently-never-working AI path would otherwise be invisible.
    console.warn("[recap] generation failed, falling back to template:", error instanceof Error ? error.message : error);
    return NextResponse.json({ recap: null });
  }
}
