import type { Roster } from "@/domain/types";
import { SITE_HOST } from "@/content/site";
import type { SeriesResult } from "@/domain/simulation/simulation";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { chemistryBonuses } from "@/domain/draft/chemistry";
import { netAdjustment, playerAdjustments, signed } from "@/domain/draft/adjustments";
import { eraLabel, ROSTER_POSITIONS } from "@/domain/types";
import { getTier } from "@/domain/players/tiers";
import { jerseyNumber } from "@/domain/types";

/**
 * Generates a shareable PNG image of the user's draft result using Canvas.
 * Returns a Blob suitable for Web Share API or download.
 */
export async function generateShareCard(opts: {
  roster: Roster;
  series: SeriesResult;
  avgRating: number;
  poolName: string;
  playerName: string;
  /** The pool, for chemistry (off in a team's pool, by country in the International one). */
  category?: string;
}): Promise<Blob | null> {
  const { roster, series, avgRating, poolName, playerName, category } = opts;
  const players = roster.filter(Boolean).map((e) => e!);
  const chemistry = chemistryBonuses(roster, category);
  if (players.length === 0) return null;

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // ── Background ──
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0a0a0c");
  grad.addColorStop(1, "#111115");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle border
  ctx.strokeStyle = "#2a2a30";
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  // ── Header ──
  ctx.textAlign = "center";

  // "COURTSIDE GM" brand
  ctx.font = "bold 28px system-ui, sans-serif";
  ctx.fillStyle = "#6b6b78";
  ctx.letterSpacing = "8px";
  ctx.fillText("COURTSIDE GM", W / 2, 80);
  ctx.letterSpacing = "0px";

  // Pool name
  ctx.font = "600 32px system-ui, sans-serif";
  ctx.fillStyle = "#ffd700";
  ctx.fillText(poolName, W / 2, 130);

  // Player name + result
  const userWins = series.userWins;
  const cpuWins = series.cpuWins;
  const won = userWins > cpuWins;
  const resultText = won ? "VICTORY" : "DEFEAT";
  const resultColor = won ? "#22c55e" : "#ef4444";

  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.fillStyle = resultColor;
  ctx.fillText(resultText, W / 2, 210);

  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.fillStyle = "#e8e8ec";
  ctx.fillText(`${userWins} - ${cpuWins}`, W / 2, 265);

  ctx.font = "600 24px system-ui, sans-serif";
  ctx.fillStyle = "#6b6b78";
  ctx.fillText(`${playerName}'s Team  ·  ${avgRating.toFixed(1)} OVR`, W / 2, 310);

  // ── Player rows ──
  const startY = 360;
  const rowH = 140;
  const rowPadX = 60;

  for (let i = 0; i < players.length; i++) {
    const entry = players[i];
    const player = entry.player;
    const y = startY + i * rowH;
    const tier = getTier(player.rating);
    // His adjustments' net, as every row shows it (out of position, chemistry).
    const net = netAdjustment(
      playerAdjustments({ penalty: penaltyForSlot(player.positions, i), chemistry: chemistry[i] }),
    );
    const position = ROSTER_POSITIONS[i];

    // Row background
    ctx.fillStyle = "#141418";
    roundRect(ctx, rowPadX, y, W - rowPadX * 2, rowH - 12, 16);
    ctx.fill();

    // Tier-colored left accent bar
    ctx.fillStyle = metal(ctx, tier.stops, rowPadX, y, rowPadX + 6, y + rowH - 12);
    roundRect(ctx, rowPadX, y, 6, rowH - 12, 3);
    ctx.fill();

    // Position badge
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.fillStyle = "#6b6b78";
    ctx.textAlign = "left";
    ctx.fillText(position, rowPadX + 24, y + 42);

    // Jersey number circle
    const circleX = rowPadX + 120;
    const circleY = y + (rowH - 12) / 2;
    ctx.beginPath();
    ctx.arc(circleX, circleY, 30, 0, Math.PI * 2);
    ctx.fillStyle = "#1e1e24";
    ctx.fill();
    ctx.font = "bold 24px system-ui, sans-serif";
    ctx.fillStyle = "#e8e8ec";
    ctx.textAlign = "center";
    ctx.fillText(jerseyNumber(player), circleX, circleY + 8);

    // Player name
    ctx.textAlign = "left";
    ctx.font = "bold 28px system-ui, sans-serif";
    ctx.fillStyle = "#e8e8ec";
    ctx.fillText(player.name, rowPadX + 170, y + 40);

    // Position + era
    ctx.font = "500 20px system-ui, sans-serif";
    ctx.fillStyle = "#6b6b78";
    ctx.fillText(`${player.positions.join("/")}  ·  ${eraLabel(player)}`, rowPadX + 170, y + 72);

    // Accolades (first 3)
    const accolades = player.accolades.slice(0, 3);
    let ax = rowPadX + 170;
    ctx.font = "600 16px system-ui, sans-serif";
    for (const a of accolades) {
      const tw = ctx.measureText(a).width + 16;
      ctx.fillStyle = "rgba(255, 215, 0, 0.1)";
      roundRect(ctx, ax, y + 82, tw, 26, 13);
      ctx.fill();
      ctx.fillStyle = "#ffd700";
      ctx.textAlign = "left";
      ctx.fillText(a, ax + 8, y + 100);
      ax += tw + 6;
    }

    // Rating on the right
    ctx.textAlign = "right";
    ctx.font = "bold 44px system-ui, sans-serif";
    ctx.fillStyle = metal(ctx, tier.stops, W - rowPadX - 110, y + 15, W - rowPadX - 24, y + 60);
    ctx.fillText(String(player.rating), W - rowPadX - 24, y + 55);

    if (net !== 0) {
      ctx.font = "bold 18px system-ui, sans-serif";
      ctx.fillStyle = net > 0 ? "#34d399" : "#ef4444";
      ctx.fillText(signed(net), W - rowPadX - 24, y + 82);
    }
  }

  // ── Footer ──
  const footerY = startY + players.length * rowH + 20;
  ctx.textAlign = "center";
  ctx.font = "600 24px system-ui, sans-serif";
  ctx.fillStyle = "#6b6b78";
  ctx.fillText(SITE_HOST, W / 2, footerY + 30);

  // Convert to blob
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

/** Helper: draw a rounded rectangle path */
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** A tier's metal as a canvas gradient across a box (src/domain/players/tiers.ts). */
function metal(ctx: CanvasRenderingContext2D, stops: string[], x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}
