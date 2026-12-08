import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { RECAP_FORMATS, recapFormatOf, type RecapBoxLine, type RecapPlayer } from "@/domain/recap/recapShared";

// Server-only: the API key never reaches the browser. Shared by the CPU-game
// recap route and head-to-head matches.

// A one-paragraph recap from structured data doesn't need the top model; the
// mid tier writes it just as well for a fraction of the cost per game.
const MODEL = "claude-sonnet-5-5";
// A recap is a handful of sentences; this leaves headroom for brief thinking
// while capping the worst-case cost of any single call.
const MAX_TOKENS = 1500;
const REQUEST_TIMEOUT_MS = 15_000;

export { recapPlayers, type RecapPlayer } from "@/domain/recap/recapShared";

export function rosterLines(roster: RecapPlayer[]): string {
  return roster
    .map((p) => {
      const penalty = p.rating - p.effectiveRating;
      const outOfPosition =
        penalty > 0
          ? ` — natural ${p.positions}, so playing ${p.positionAssigned} costs him ${penalty} (${p.effectiveRating} effective)`
          : "";
      const how = p.picked ? "taken with a pick (no money in this draft)" : `bought for $${p.paid}`;
      return `- ${p.positionAssigned}: ${p.name}, rated ${p.rating}, ${how}${outOfPosition}`;
    })
    .join("\n");
}

const RULES = [
  "- First line: a short, punchy headline of 2 to 5 words (like 'Rose Wins Game 7' or 'Upset in Six'),",
  "  no period, no quotes, no markdown. Then a new line and the recap: 3 to 5 sentences in one paragraph,",
  "  no bullet points, no preamble. The recap shouldn't repeat the headline.",
  "- Explain WHY it went the way it did: name the players who decided it, and call out any",
  "  player who was played out of position and what it cost.",
  "- Use the real scorelines and game numbers given. Never invent a statistic, award, or event that",
  "  isn't in the data — no made-up point totals, rebounds, or injuries.",
  "- Confident sportswriter voice. No emoji. Output only the recap text.",
];

/** The CPU game: written to the player as "you", against "the CPU". */
export const SYSTEM_VS_CPU = [
  "You write short recaps of simulated basketball series and games for a drafting game.",
  "",
  "Rules:",
  RULES[0],
  "- Address the player as 'you' and their opponent as 'the CPU'.",
  ...RULES.slice(1),
].join("\n");

/** Head-to-head: one recap both GMs read, so it names both and takes no side. */
export const SYSTEM_HEAD_TO_HEAD = [
  "You write short recaps of simulated basketball series and games for a drafting game.",
  "Two people drafted against each other; both will read this same recap.",
  "",
  "Rules:",
  RULES[0],
  "- Refer to the two GMs by the names given, in the third person. Never write 'you' or 'the CPU'.",
  "- Stay neutral: credit the winner without mocking the loser.",
  ...RULES.slice(1),
].join("\n");

export interface SeriesForPrompt {
  category: string;
  a: { label: string; roster: RecapPlayer[]; avg: number };
  b: { label: string; roster: RecapPlayer[]; avg: number };
  /** Scores from side a's point of view. */
  games: { game: number; a: number; b: number }[];
  aWins: number;
  bWins: number;
  /** Single games (Blacktop): each side's box score, so the recap can name who scored. */
  box?: { a: RecapBoxLine[]; b: RecapBoxLine[] };
}

const boxLines = (lines: RecapBoxLine[]) =>
  lines.map((l) => `- ${l.name}: ${l.pts} pts, ${l.reb} reb, ${l.ast} ast`).join("\n");

export function buildPrompt(s: SeriesForPrompt): string {
  const f = RECAP_FORMATS[recapFormatOf(s.a.roster)];
  const winner = s.aWins > s.bWins ? s.a.label : s.b.label;
  const rosters = [
    `${s.a.label.toUpperCase()} ROSTER (team strength ${s.a.avg.toFixed(1)}, the number the game sim uses):`,
    rosterLines(s.a.roster),
    "",
    `${s.b.label.toUpperCase()} ROSTER (team strength ${s.b.avg.toFixed(1)}, the number the game sim uses):`,
    rosterLines(s.b.roster),
    "",
  ];
  if (f.single) {
    const g = s.games[0];
    return [
      `Category: ${s.category}. Each side drafted ${f.words} players with a $${f.budget} budget in a blind-bid auction, then played ONE half-court game, first to 21 (slots: G guard, W wing, B big). It is a single game, not a series: never mention a series, other games, or games won.`,
      "",
      ...rosters,
      `FINAL: ${s.a.label} ${g.a}, ${s.b.label} ${g.b}. ${winner} won.`,
      ...(s.box
        ? [
            "",
            `${s.a.label.toUpperCase()} BOX SCORE:`,
            boxLines(s.box.a),
            "",
            `${s.b.label.toUpperCase()} BOX SCORE:`,
            boxLines(s.box.b),
            "",
            "You may use these box-score numbers; invent no others.",
          ]
        : []),
      "",
      "Write the recap of the game in 3 to 5 sentences.",
    ].join("\n");
  }
  return [
    `Category: ${s.category}. Each side drafted ${f.words} players with a $${f.budget} budget in a blind-bid auction, then played a best-of-seven series.`,
    "",
    ...rosters,
    "SERIES:",
    ...s.games.map((g) => `- Game ${g.game}: ${s.a.label} ${g.a}, ${s.b.label} ${g.b}`),
    "",
    `${winner} won the series ${Math.max(s.aWins, s.bWins)}-${Math.min(s.aWins, s.bWins)}.`,
    "",
    "Write the recap.",
  ].join("\n");
}

/** Asks the model for a recap. Null on any failure, so callers fall back to the template. */
export async function writeRecap(system: string, prompt: string, tag: string): Promise<string | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  // No key configured is the normal case, not an error.
  if (!apiKey) return null;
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
      system,
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal") {
      console.warn(`[${tag}] model declined the request:`, response.stop_details);
      return null;
    }
    const text = response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim();
    if (!text) console.warn(`[${tag}] model returned no text; stop_reason:`, response.stop_reason);
    return text || null;
  } catch (error) {
    // Rate limits, timeouts, exhausted credit, a bad key — all of it degrades
    // to the template recap. Logged because the player never sees it.
    console.warn(
      `[${tag}] generation failed, falling back to template:`,
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}
