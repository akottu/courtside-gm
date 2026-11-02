import Anthropic from "@anthropic-ai/sdk";
import playersData from "@/data/players.json";
import { buildSeriesFacts, parseRecapRequest } from "@/lib/recap";
import type { Player } from "@/lib/types";

const PLAYERS = playersData as Player[];
// Read the key on every request, not at build time.
export const dynamic = "force-dynamic";

const MODEL = "claude-haiku-5-5";
const MAX_BODY_BYTES = 4_000;
const MAX_RECAP_CHARS = 1_200;

const SYSTEM_PROMPT = `You write the post-series recap for Courtside GM, a game where the player drafts a five-man lineup of NBA legends and plays a best-of-seven series against a CPU opponent.

Write like a sports columnist recapping a playoff series: vivid and specific, 4 to 6 sentences, one paragraph of plain prose. No markdown, headings, lists, or emoji.

Rules:
- Use only the facts you are given. Do not invent stats, injuries, quotes, plays, or minutes.
- Address the player as "you" and "your squad"; call the opponent "the CPU".
- Name the players who decided the series. If a player has an outOfPositionPenalty of 5 or more, you may point out that playing out of position hurt that team.
- Reference specific games and scores where they tell the story (a blowout, a close game, a comeback, the clincher).
- End with the final series result.`;

// Open /api/recap in a browser to check the setup without generating
// anything. Reports only whether a key is present and looks like an
// Anthropic key, never the key itself.
export function GET() {
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  return Response.json({
    configured: key.length > 0,
    looksLikeAnthropicKey: key.startsWith("sk-ant-"),
    model: MODEL,
  });
}

function failureReason(err: unknown): string {
  if (err instanceof Anthropic.APIError) {
    if (err.status === 401) return "invalid_api_key";
    if (err.status === 403) return "permission_denied";
    if (err.status === 404) return "model_not_found";
    if (err.status === 429) return "rate_limited";
    if (err.status === 400 && /credit/i.test(err.message)) return "no_credits";
    return `upstream_${err.status ?? "error"}`;
  }
  if (err instanceof Anthropic.APIConnectionTimeoutError) return "timeout";
  return "unknown";
}

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "AI recap is not configured", reason: "not_configured" }, { status: 503 });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ error: "Request too large" }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseRecapRequest(body, PLAYERS);
  if (!parsed) {
    return Response.json({ error: "Invalid series" }, { status: 400 });
  }

  const facts = buildSeriesFacts(parsed.series, parsed.userRoster, parsed.cpuRoster);

  try {
    const client = new Anthropic({ timeout: 10_000, maxRetries: 1 });
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: 600,
      // A short recap doesn't need extended thinking, and thinking tokens
      // count against max_tokens, which left no room for the recap itself.
      thinking: { type: "disabled" },
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Write the recap for this series.\n\n${JSON.stringify(facts, null, 2)}`,
        },
      ],
    });

    const recap = message.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim()
      .slice(0, MAX_RECAP_CHARS);

    if (!recap) {
      const blockTypes = message.content.map((block) => block.type).join(",") || "none";
      console.error(`Recap generation returned no text (stop_reason=${message.stop_reason}, blocks=${blockTypes})`);
      return Response.json(
        { error: "Empty recap", reason: `empty_response:${message.stop_reason}:${blockTypes}` },
        { status: 502 }
      );
    }
    return Response.json({ recap });
  } catch (err) {
    const reason = failureReason(err);
    console.error(`Recap generation failed (${reason}):`, err);
    return Response.json({ error: "Recap generation failed", reason }, { status: 502 });
  }
}
