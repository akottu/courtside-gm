import "server-only";
// In app/, not server/: it draws the jerseys with the site's JerseySvg component.
import { ImageResponse } from "next/og";
import JerseySvg from "@/components/ui/JerseySvg";
import { DEFAULT_JERSEY_FONT } from "@/domain/progression/jerseyFonts";
import { currentDay } from "@/domain/progression/missions";
import { previewJerseys } from "@/domain/site/previewJerseys";
import { SERIES_GAMES } from "@/domain/simulation/simulation";
import { STARTING_BUDGET } from "@/domain/types";
import type { LetteringOutliner } from "@/domain/progression/jerseyText";
import {
  cardJerseys,
  cardText,
  headlineSize,
  MYSTERY_JERSEYS,
  type CardData,
  type CardJersey,
  type CardText,
} from "@/domain/site/shareCards";
import { cardFonts } from "@/server/share/cardFonts";
import { jerseyOutliner } from "@/server/share/jerseyLettering";

/**
 * The link-preview card (1200x630) every preview shares: the wordmark, the words on the left, and a starting five's
 * jerseys fanned out on a half court under a spotlight on the right. Drawn by Satori (next/og), which has no CSS
 * gradients worth the name, no z-index and no page fonts inside an SVG: the gradients are SVG's, things are painted
 * back to front, and the jersey lettering is traced to outlines (jerseyLettering.ts).
 */

export const CARD_SIZE = { width: 1200, height: 630 };
const W = CARD_SIZE.width;
const H = CARD_SIZE.height;
const BRAND = "#F59E0B";
const BRAND_TEXT = "#FBBF24";
/** The wordmark's GM (tailwind.config.ts gold). */
const GOLD = "#FBBF24";

/** The five's places: the middle (biggest) one first, then inner left, inner right, outer left, outer right. */
const FAN = [
  { x: 842, y: 110, w: 236, rot: 0 },
  { x: 712, y: 176, w: 190, rot: -10 },
  { x: 990, y: 176, w: 190, rot: 10 },
  { x: 628, y: 300, w: 158, rot: -20 },
  { x: 1036, y: 300, w: 158, rot: 20 },
];

/**
 * The floor: a half court seen from above (hoop at the top; maple planks, the lane, the arcs, in feet, 50 wide by
 * 47 deep) on the card's right, under a spotlight on the five, the arena dark around it and the left side dark for
 * the words.
 */
function Floor() {
  const planks = Array.from({ length: 25 }, (_, i) => (
    <rect key={i} x={i * 2} y={0} width={2} height={47} fill={["#B98A52", "#C49660", "#AF8049"][i % 3]} />
  ));
  const line = { stroke: "#F3E6D3", strokeWidth: 0.22, fill: "none" };
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <radialGradient id="dark" cx="940" cy="330" r="420" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0A0A0A" stopOpacity="0" />
          <stop offset="0.55" stopColor="#0A0A0A" stopOpacity="0.35" />
          <stop offset="1" stopColor="#0A0A0A" stopOpacity="0.97" />
        </radialGradient>
        <radialGradient id="light" cx="940" cy="250" r="330" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFF0C8" stopOpacity="0.2" />
          <stop offset="1" stopColor="#FFF0C8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="left" x1="0" y1="0" x2={W} y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0.44" stopColor="#0A0A0A" stopOpacity="1" />
          <stop offset="0.56" stopColor="#0A0A0A" stopOpacity="0.45" />
          <stop offset="0.68" stopColor="#0A0A0A" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="#0A0A0A" />
      <g transform="translate(560 -40) scale(15.2)">
        {planks}
        <rect x={17} y={0} width={16} height={19} fill="#7B8189" />
        <rect x={17} y={0} width={16} height={19} {...line} />
        <path d="M19 19 A6 6 0 0 0 31 19" {...line} />
        <path d="M19 19 A6 6 0 0 1 31 19" {...line} strokeDasharray="0.9 0.9" />
        <path d="M3 0 V14 A23.75 23.75 0 0 0 47 14 V0" {...line} />
        <path d="M21 5.25 A4 4 0 0 0 29 5.25" {...line} />
        <path d="M22 4 H28" stroke="#F3E6D3" strokeWidth={0.4} />
        <circle cx={25} cy={5.25} r={0.75} stroke="#E8612C" strokeWidth={0.3} fill="none" />
        <path d="M0 0 V47 M50 0 V47" {...line} />
      </g>
      <rect width={W} height={H} fill="url(#dark)" />
      <rect width={W} height={H} fill="url(#light)" />
      <rect width={W} height={H} fill="url(#left)" />
    </svg>
  );
}

function Wordmark() {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 9 }}>
      {/* COURTSIDE in Bungee with Bungee Inline over it in dark grey: only the inline stripe shows white. */}
      <div style={{ display: "flex", position: "relative", fontFamily: "Bungee", fontSize: 38, color: "#fff" }}>
        COURTSIDE
        <div style={{ position: "absolute", left: 0, top: 0, fontFamily: "Bungee Inline", color: "#262626" }}>
          COURTSIDE
        </div>
      </div>
      <div style={{ fontFamily: "Bungee", fontSize: 30, color: GOLD }}>GM</div>
    </div>
  );
}

function Card({ text, five, outline }: { text: CardText; five: readonly CardJersey[]; outline: LetteringOutliner }) {
  // Drawn back to front: the outer pair, the inner pair, the middle one.
  const order = [3, 4, 1, 2, 0].filter((i) => i < five.length);
  const size = headlineSize(text.lines, !!text.score);
  return (
    <div style={{ width: W, height: H, display: "flex", position: "relative", background: "#0A0A0A" }}>
      <Floor />
      {order.map((i) => {
        const at = FAN[i];
        const j = five[i];
        return (
          <div
            key={j.key}
            style={{
              position: "absolute",
              left: at.x,
              top: at.y,
              width: at.w,
              height: at.w * 1.12,
              display: "flex",
              transform: `rotate(${at.rot}deg)`,
            }}
          >
            <JerseySvg
              kit={j.kit}
              number={j.number}
              id={`j${j.key}`}
              width={at.w}
              height={at.w * 1.12}
              outline={outline}
            />
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 64, top: 56, display: "flex" }}>
        <Wordmark />
      </div>
      <div
        style={{
          position: "absolute",
          left: 64,
          top: text.label ? 150 : 166,
          width: 560,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {text.label && (
          <div
            style={{
              fontFamily: "Rye",
              fontSize: 24,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: BRAND_TEXT,
              marginBottom: 12,
            }}
          >
            {text.label}
          </div>
        )}
        {text.lines.map((line, i) => (
          <div
            key={i}
            style={{
              fontFamily: "Bungee",
              fontSize: size,
              lineHeight: 1.02,
              color: i === 0 ? "#fff" : BRAND_TEXT,
            }}
          >
            {line}
          </div>
        ))}
        {text.score && (
          <div
            style={{
              fontFamily: "Oxanium",
              fontWeight: 800,
              fontSize: 96,
              lineHeight: 1,
              color: "#fff",
              marginTop: 8,
              letterSpacing: -2,
            }}
          >
            {text.score}
          </div>
        )}
        {text.sub && (
          <div
            style={{
              fontFamily: "Zilla Slab",
              fontWeight: 400,
              fontSize: text.sub.length > 34 ? 26 : 30,
              lineHeight: 1.25,
              color: "#E5E5E5",
              marginTop: text.score ? 10 : 24,
            }}
          >
            {text.sub}
          </div>
        )}
      </div>
      <div style={{ position: "absolute", left: 64, bottom: 56, display: "flex", alignItems: "center", gap: 22 }}>
        <div
          style={{
            display: "flex",
            fontFamily: "Titillium Web",
            fontWeight: 700,
            fontSize: 30,
            color: "#000",
            background: BRAND,
            borderRadius: 999,
            padding: "8px 28px",
          }}
        >
          {text.cta}
        </div>
        <div style={{ fontFamily: "Oxanium", fontWeight: 600, fontSize: 26, color: "#D4D4D4" }}>courtsidegm.com</div>
      </div>
    </div>
  );
}

/** Renders a card: its words beside its five jerseys. `cache` is the response's Cache-Control. */
export async function renderArenaCard(
  text: CardText,
  five: readonly CardJersey[],
  cache: string,
): Promise<ImageResponse> {
  const [fonts, outline] = await Promise.all([
    cardFonts(),
    jerseyOutliner(five.map((j) => j.kit.font ?? DEFAULT_JERSEY_FONT)),
  ]);
  return new ImageResponse(<Card text={text} five={five} outline={outline} />, {
    ...CARD_SIZE,
    fonts,
    headers: { "Cache-Control": cache },
  });
}

/** The site card's five for a day (YYYY-MM-DD, Eastern): legends' jerseys, new each day (previewJerseys). */
export const siteFive = (day: string): CardJersey[] => previewJerseys(day);

/** The site card's words: the pitch, no label. */
export const SITE_TEXT: CardText = {
  lines: ["Draft NBA legends.", "Win the series."],
  sub: `$${STARTING_BUDGET} budget · blind bids · best-of-${SERIES_GAMES}`,
  cta: "Play free",
};

/**
 * Renders the card for a share link, a match, a group or a challenge; anything without one of its own gets the site
 * card with today's five.
 */
export async function renderShareCard(d: CardData, cache: string): Promise<ImageResponse> {
  if (d.kind === "default") return renderArenaCard(SITE_TEXT, siteFive(currentDay()), cache);
  return renderArenaCard(cardText(d), cardJerseys(d) ?? MYSTERY_JERSEYS, cache);
}
