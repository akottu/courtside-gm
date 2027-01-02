import type { Roster } from "@/domain/types";
import { SITE_HOST } from "@/content/site";
import type { SeriesResult } from "@/domain/simulation/simulation";
import { eraLabel, jerseyNumber, ROSTER_POSITIONS } from "@/domain/types";
import { getTier } from "@/domain/players/tiers";

/**
 * The frames of the "Save your draft" story video: a 9:16 clip of the roster
 * coming in one player at a time, the series game by game, then the result.
 * No bids or dollar amounts anywhere (TikTok reads a dollar sign as gambling).
 */
export interface StoryData {
  roster: Roster;
  series: SeriesResult;
  teamScore: number;
  poolName: string;
  gmName: string;
}

export const STORY_W = 1080;
export const STORY_H = 1920;
export const STORY_FPS = 30;

// Timeline, in seconds.
const INTRO = 0.8;
const PER_PLAYER = 0.65;
const PER_GAME = 0.35;
const RESULT_HOLD = 2.6;

export function storyLength(data: StoryData): number {
  return INTRO + 5 * PER_PLAYER + data.series.games.length * PER_GAME + RESULT_HOLD;
}

const BG = "#0B0B0E";
const CARD = "#16161B";
const TEXT = "#ECECF1";
const MUTED = "#8A8A96";
const WIN = "#22C55E";
const LOSS = "#EF4444";
const BRAND = "#F5B83D";
const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";

// Stories cover the top ~250px and bottom ~300px with their own buttons.
const TOP = 250;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

/** Draws the frame at time `t` (seconds). */
export function drawStoryFrame(ctx: CanvasRenderingContext2D, data: StoryData, t: number) {
  const players = data.roster.filter(Boolean).map((e) => e!.player);
  const games = data.series.games;
  const won = data.series.winner === "user";

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, STORY_W, STORY_H);
  const glow = ctx.createRadialGradient(STORY_W / 2, 0, 50, STORY_W / 2, 0, 1100);
  glow.addColorStop(0, won ? "rgba(34,197,94,0.16)" : "rgba(239,68,68,0.14)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // Header
  const a = easeOut(t / INTRO);
  ctx.globalAlpha = a;
  ctx.textAlign = "center";
  ctx.fillStyle = BRAND;
  ctx.font = `800 34px ${FONT}`;
  ctx.letterSpacing = "10px";
  ctx.fillText("COURTSIDE GM", STORY_W / 2, TOP);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = TEXT;
  ctx.font = `700 54px ${FONT}`;
  ctx.fillText(data.poolName, STORY_W / 2, TOP + 80);
  ctx.fillStyle = MUTED;
  ctx.font = `500 32px ${FONT}`;
  ctx.fillText(`${data.gmName}'s starting five`, STORY_W / 2, TOP + 132);
  ctx.globalAlpha = 1;

  // Players, one at a time from the right
  const rowY = TOP + 170;
  const rowH = 140;
  players.forEach((p, i) => {
    const start = INTRO + i * PER_PLAYER;
    const k = easeOut((t - start) / 0.4);
    if (k <= 0) return;
    const x = 60 + (1 - k) * 500;
    const y = rowY + i * (rowH + 10);
    const tier = getTier(p.rating);
    ctx.globalAlpha = k;
    ctx.fillStyle = CARD;
    roundRect(ctx, x, y, STORY_W - 120, rowH, 24);
    ctx.fill();
    ctx.fillStyle = metal(ctx, tier.stops, x, y, x + 10, y + rowH);
    roundRect(ctx, x, y, 10, rowH, 5);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = MUTED;
    ctx.font = `800 28px ${FONT}`;
    ctx.fillText(ROSTER_POSITIONS[i], x + 40, y + rowH / 2 + 10);

    ctx.fillStyle = "#222229";
    ctx.beginPath();
    ctx.arc(x + 170, y + rowH / 2, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = TEXT;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(jerseyNumber(p), x + 170, y + rowH / 2 + 12);

    ctx.textAlign = "left";
    ctx.fillStyle = TEXT;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(fit(ctx, p.name, 520), x + 238, y + 66);
    ctx.fillStyle = MUTED;
    ctx.font = `500 28px ${FONT}`;
    ctx.fillText(`${p.teams[0] ?? ""} · ${eraLabel(p)}`, x + 238, y + 110);

    ctx.textAlign = "right";
    ctx.font = `900 64px ${FONT}`;
    ctx.fillStyle = metal(ctx, tier.stops, x + STORY_W - 300, y + 40, x + STORY_W - 160, y + 110);
    ctx.fillText(String(p.rating), x + STORY_W - 160, y + rowH / 2 + 22);
    ctx.globalAlpha = 1;
  });

  // The series, game by game
  const seriesStart = INTRO + 5 * PER_PLAYER;
  const gy = rowY + 5 * (rowH + 10) + 30;
  const boxW = 124;
  const gap = 12;
  const totalW = games.length * boxW + (games.length - 1) * gap;
  games.forEach((g, i) => {
    const k = easeOut((t - seriesStart - i * PER_GAME) / 0.25);
    if (k <= 0) return;
    const x = (STORY_W - totalW) / 2 + i * (boxW + gap);
    ctx.globalAlpha = k;
    ctx.fillStyle = g.userWin ? "rgba(34,197,94,0.16)" : "rgba(239,68,68,0.14)";
    roundRect(ctx, x, gy, boxW, 150, 18);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = MUTED;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(`G${g.game}`, x + boxW / 2, gy + 38);
    ctx.fillStyle = g.userWin ? WIN : LOSS;
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText(g.userWin ? "W" : "L", x + boxW / 2, gy + 90);
    ctx.fillStyle = TEXT;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText(`${g.userScore}-${g.cpuScore}`, x + boxW / 2, gy + 130);
    ctx.globalAlpha = 1;
  });

  // The result
  const resultStart = seriesStart + games.length * PER_GAME;
  const r = easeOut((t - resultStart) / 0.35);
  if (r > 0) {
    const ry = gy + 275;
    ctx.globalAlpha = r;
    ctx.textAlign = "center";
    ctx.save();
    ctx.translate(STORY_W / 2, ry);
    ctx.scale(0.7 + 0.3 * r, 0.7 + 0.3 * r);
    ctx.fillStyle = won ? WIN : LOSS;
    ctx.font = `900 120px ${FONT}`;
    ctx.fillText(`${won ? "WON" : "LOST"} ${data.series.userWins}-${data.series.cpuWins}`, 0, 0);
    ctx.restore();
    ctx.fillStyle = TEXT;
    ctx.font = `600 36px ${FONT}`;
    ctx.fillText(`Power ${data.teamScore.toFixed(1)}`, STORY_W / 2, ry + 70);
    ctx.fillStyle = BRAND;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText("Think you can do better?", STORY_W / 2, ry + 150);
    ctx.fillStyle = TEXT;
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(SITE_HOST, STORY_W / 2, ry + 206);
    ctx.globalAlpha = 1;
  }
}

/** Shortens a name with an ellipsis until it fits. */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A tier's metal as a canvas gradient across a box (src/domain/players/tiers.ts). */
function metal(ctx: CanvasRenderingContext2D, stops: string[], x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}
