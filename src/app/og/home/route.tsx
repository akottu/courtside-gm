import { ImageResponse } from "next/og";
import JerseySvg from "@/components/ui/JerseySvg";
import { previewJerseys, type PreviewJersey } from "@/domain/site/previewJerseys";
import { currentDay } from "@/domain/progression/missions";
import { DEFAULT_JERSEY_FONT } from "@/domain/progression/jerseyFonts";
import { STARTING_BUDGET } from "@/domain/types";
import { SERIES_GAMES } from "@/domain/simulation/simulation";
import { cardFonts } from "@/server/share/cardFonts";
import { jerseyOutliner } from "@/server/share/jerseyLettering";
import type { LetteringOutliner } from "@/domain/progression/jerseyText";

// The site's link preview (1200x630): the wordmark, the pitch, and a starting five of legends' jerseys on a half
// court under a spotlight. ?d=YYYY-MM-DD draws that day's five (the home page links today's, so a shared link
// shows the five of the day it was shared); without it, today's.
// Node, not edge: the drawing engine plus the fonts went over Vercel's 1 MB edge-function limit (Hobby), which
// failed every deploy. Each day's image is drawn once and cached, so the CPU is small.
export const runtime = "nodejs";

const W = 1200;
const H = 630;
const BRAND = "#F59E0B";
const BRAND_TEXT = "#FBBF24";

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
 * the words. All one SVG, since the gradients are SVG's.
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

function Jersey({ j, at, outline }: { j: PreviewJersey; at: (typeof FAN)[number]; outline: LetteringOutliner }) {
  return (
    <div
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
      <JerseySvg kit={j.kit} number={j.number} id={`j${j.key}`} width={at.w} height={at.w * 1.12} outline={outline} />
    </div>
  );
}

function Wordmark() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div
        style={{
          fontFamily: "Barlow Condensed",
          fontSize: 40,
          color: "#fff",
          letterSpacing: -0.5,
          transform: "skewX(-10deg)",
        }}
      >
        COURTSIDE
      </div>
      <div
        style={{
          display: "flex",
          fontFamily: "Courtside Varsity",
          fontSize: 34,
          color: "#000",
          background: BRAND,
          borderRadius: 7,
          padding: "2px 10px 0",
        }}
      >
        GM
      </div>
    </div>
  );
}

function Card({ five, outline }: { five: PreviewJersey[]; outline: LetteringOutliner }) {
  // Drawn back to front: the outer pair, the inner pair, the middle one.
  const order = [3, 4, 1, 2, 0].filter((i) => i < five.length);
  return (
    <div style={{ width: W, height: H, display: "flex", position: "relative", background: "#0A0A0A" }}>
      <Floor />
      {order.map((i) => (
        <Jersey key={five[i].key} j={five[i]} at={FAN[i]} outline={outline} />
      ))}
      <div style={{ position: "absolute", left: 64, top: 56, display: "flex" }}>
        <Wordmark />
      </div>
      <div style={{ position: "absolute", left: 64, top: 166, display: "flex", flexDirection: "column" }}>
        <div style={{ fontFamily: "Barlow Condensed", fontSize: 84, lineHeight: 0.95, color: "#fff" }}>
          Draft NBA legends.
        </div>
        <div style={{ fontFamily: "Barlow Condensed", fontSize: 84, lineHeight: 0.95, color: BRAND_TEXT }}>
          Win the series.
        </div>
        <div style={{ fontFamily: "Dosis", fontWeight: 500, fontSize: 30, color: "#E5E5E5", marginTop: 26 }}>
          {`$${STARTING_BUDGET} budget · blind bids · best-of-${SERIES_GAMES}`}
        </div>
      </div>
      <div style={{ position: "absolute", left: 64, bottom: 56, display: "flex", alignItems: "center", gap: 22 }}>
        <div
          style={{
            display: "flex",
            fontFamily: "Barlow Condensed",
            fontSize: 32,
            color: "#000",
            background: BRAND,
            borderRadius: 999,
            padding: "8px 28px",
          }}
        >
          Play free
        </div>
        <div style={{ fontFamily: "Oxanium", fontWeight: 600, fontSize: 26, color: "#D4D4D4" }}>courtsidegm.com</div>
      </div>
    </div>
  );
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("d");
  const day = asked && DAY.test(asked) ? asked : currentDay();
  const five = previewJerseys(day);
  const [fonts, outline] = await Promise.all([
    cardFonts(),
    jerseyOutliner(five.map((j) => j.kit.font ?? DEFAULT_JERSEY_FONT)),
  ]);
  return new ImageResponse(<Card five={five} outline={outline} />, {
    width: W,
    height: H,
    fonts,
    headers: {
      // A dated card never changes; today's turns over at midnight Eastern.
      "Cache-Control":
        asked && DAY.test(asked)
          ? "public, max-age=31536000, immutable"
          : "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
