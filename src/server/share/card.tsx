import "server-only";
// The card is drawn by Satori (next/og), which needs plain <img>: next/image can't run there.
/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import playersData from "@/content/players.json";
import { asInPool, CATEGORIES } from "@/domain/players/categories";
import { JERSEY_PATH, jerseyColors, type JerseyLook } from "@/domain/players/jerseyColors";
import { jerseyArt } from "@/domain/players/jerseyDesigns";
import type { Player } from "@/domain/types";
import { jerseyNumber } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";

/**
 * Link-preview cards (1200x630) for iMessage, Slack, Discord and X. Every
 * card is built to read at thumbnail size: one big line, one supporting
 * line, big jerseys, nothing small that matters.
 */

export type CardData =
  | { kind: "default"; trio?: number[] }
  | { kind: "invite"; host: string; category: string; format: string; size?: number; filled?: number; live?: boolean }
  | { kind: "duel-final"; winner: string; loser: string; score: string; category: string; lineup: number[] }
  | { kind: "result"; won: boolean; score: string; opponent: string; category: string; lineup: number[] }
  | { kind: "challenge"; rank: number; of: number; score: string; rating: string; category: string; lineup: number[] }
  | {
      kind: "group-final";
      place: number;
      size: number;
      category: string;
      lineup: number[];
      champion?: string;
      who?: string;
    }
  | {
      kind: "beat-my-lineup";
      creator: string;
      won: boolean;
      score: string;
      rating: string;
      category: string;
      lineup: number[];
    };

const PLAYERS = playersData as Player[];
const AMBER = "#f59e0b";
const catName = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? "Courtside GM";
const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
const formatName = (f: string) => (f === "live" ? "Live" : f === "rounds" ? "Round by round" : "Sealed list");

// What a basketball fan would call them: usually the last name, a first
// initial when two players share it (K. Malone, M. Malone), or the nickname.
const KNOWN_AS: Record<string, string> = {
  "Magic Johnson": "Magic",
  "Shaquille O'Neal": "Shaq",
  "Julius Erving": "Dr. J",
  "Kareem Abdul-Jabbar": "Kareem",
  "Giannis Antetokounmpo": "Giannis",
  "Hakeem Olajuwon": "Hakeem",
  "Wilt Chamberlain": "Wilt",
};
const surname = (name: string) => name.split(" ").slice(1).join(" ") || name;
// Only stars count as a clash: Jordan is Michael even with DeAndre in the game.
const STAR = 85;
const SHARED = new Set(
  Object.entries(
    PLAYERS.filter((p) => p.rating >= STAR).reduce<Record<string, number>>(
      (acc, p) => ({ ...acc, [surname(p.name)]: (acc[surname(p.name)] ?? 0) + 1 }),
      {},
    ),
  )
    .filter(([, n]) => n > 1)
    .map(([s]) => s),
);
function lastName(name: string) {
  if (KNOWN_AS[name]) return KNOWN_AS[name];
  const last = surname(name);
  return SHARED.has(last) ? `${name[0]}. ${last}` : last;
}

function Jersey({
  teams,
  name,
  season,
  number,
  size,
  mystery = false,
  shadow = false,
}: {
  teams?: string[];
  name?: string;
  /** The season whose jersey he wears (kitSeason). */
  season?: number;
  number: string;
  size: number;
  mystery?: boolean;
  shadow?: boolean;
}) {
  const look: JerseyLook = mystery
    ? { body: "#262626", trim: "#737373", number: "#737373" }
    : jerseyColors(teams, name, undefined, season);
  const { body, trim, number: numberColor, inner, numberOutline } = look;
  const art = jerseyArt(look.detail);
  const artId = `share-${(teams?.[0] ?? "").replace(/[^A-Za-z0-9]/g, "")}`;
  const o = numberOutline;
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute", top: 0, left: 0 }}>
        {shadow && <path d={JERSEY_PATH} fill="#000" opacity={0.55} transform="translate(3 5)" />}
        <defs>
          <clipPath id={`${artId}-clip`}>
            <path d={JERSEY_PATH} />
          </clipPath>
          {art.fade && (
            <linearGradient id={`${artId}-fade`} x1="0" y1="0" x2="0" y2="1">
              <stop offset={art.fade.start} stopColor={art.fade.from} />
              <stop offset={art.fade.end} stopColor={art.fade.to} />
            </linearGradient>
          )}
        </defs>
        <path d={JERSEY_PATH} fill={body} />
        <g clipPath={`url(#${artId}-clip)`}>
          {art.fade && <rect width={100} height={100} fill={`url(#${artId}-fade)`} />}
          {art.shapes.map((s, i) => (
            <path
              key={i}
              d={s.d}
              fill={s.fill ?? "none"}
              stroke={s.stroke}
              strokeWidth={s.strokeWidth}
              opacity={s.opacity}
            />
          ))}
        </g>
        <path d={JERSEY_PATH} fill="none" stroke={trim} strokeWidth={inner ? 5 : 3.5} strokeLinejoin="round" />
        {inner && <path d={JERSEY_PATH} fill="none" stroke={inner} strokeWidth={1.8} strokeLinejoin="round" />}
        {art.sideLines && <path d="M24 46 L24 86 M76 46 L76 86" stroke={inner ?? trim} strokeWidth={2} opacity={0.6} />}
      </svg>
      <div
        style={{
          position: "absolute",
          top: size * 0.44,
          left: 0,
          width: size,
          display: "flex",
          justifyContent: "center",
          fontSize: size * (number.length > 1 ? 0.3 : 0.34),
          fontWeight: 900,
          color: numberColor,
          lineHeight: 1,
          // Outlined where the jersey's detail runs behind the number.
          ...(o
            ? { textShadow: `2px 0 ${o}, -2px 0 ${o}, 0 2px ${o}, 0 -2px ${o}, 2px 2px ${o}, -2px -2px ${o}` }
            : {}),
        }}
      >
        {number}
      </div>
    </div>
  );
}

function Lineup({ ids, size = 150, category = "" }: { ids: number[]; size?: number; category?: string }) {
  const players = (ids.map((id) => PLAYERS.find((p) => p.id === id)).filter(Boolean) as Player[]).map((p) =>
    asInPool(p, category),
  );
  return (
    <div style={{ display: "flex", gap: 4, marginLeft: -22 }}>
      {players.slice(0, 5).map((p) => (
        <div key={p.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: size + 16 }}>
          <Jersey teams={p.teams} name={p.name} season={kitSeason(p)} number={jerseyNumber(p)} size={size} />
          <div style={{ display: "flex", marginTop: -size * 0.06, fontSize: 30, fontWeight: 800, color: "#e5e5e5" }}>
            {lastName(p.name)}
          </div>
        </div>
      ))}
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: 1200,
        height: 630,
        display: "flex",
        flexDirection: "column",
        background: "#0a0a0a",
        color: "#fff",
        fontFamily: "Inter",
        padding: "58px 72px",
        position: "relative",
      }}
    >
      {children}
      <div
        style={{
          position: "absolute",
          right: 72,
          bottom: 44,
          display: "flex",
          fontSize: 26,
          fontWeight: 500,
          color: "#737373",
        }}
      >
        courtsidegm.com
      </div>
    </div>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <div
    style={{
      display: "flex",
      fontSize: 28,
      fontWeight: 800,
      letterSpacing: 4,
      color: AMBER,
      textTransform: "uppercase",
    }}
  >
    {children}
  </div>
);
const Big = ({ children, size = 92 }: { children: React.ReactNode; size?: number }) => (
  <div style={{ display: "flex", marginTop: 14, fontSize: size, fontWeight: 900, lineHeight: 1.02, letterSpacing: -2 }}>
    {children}
  </div>
);
const Sub = ({ children }: { children: React.ReactNode }) => (
  <div style={{ display: "flex", marginTop: 18, fontSize: 38, fontWeight: 500, color: "#a3a3a3" }}>{children}</div>
);
// The font subset has no arrow glyph, so the arrow is drawn.
const Cta = ({ children }: { children: React.ReactNode }) => (
  <div
    style={{
      position: "absolute",
      left: 72,
      bottom: 44,
      display: "flex",
      alignItems: "center",
      gap: 10,
      fontSize: 34,
      fontWeight: 800,
      color: AMBER,
    }}
  >
    {children}
    <svg width="34" height="34" viewBox="0 0 24 24">
      <path
        d="M5 12h14M13 6l6 6-6 6"
        stroke={AMBER}
        strokeWidth={2.8}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

function Card(d: CardData) {
  switch (d.kind) {
    case "default": {
      const trio = d.trio?.length ? d.trio : [1, 7, 6];
      const players = trio.map((id) => PLAYERS.find((p) => p.id === id)).filter(Boolean) as Player[];
      // Fanned like a hand of cards: the middle jersey biggest and in front,
      // the outer two smaller, tilted out and tucked behind it.
      const fan = [
        { size: 215, rotate: -24, left: 10, top: 128 },
        { size: 330, rotate: -3, left: 140, top: 0 },
        { size: 205, rotate: 22, left: 378, top: 138 },
      ];
      // Painted back to front (the renderer ignores z-index): outer two first,
      // the middle jersey last so it and its name sit on top.
      const order = [0, 2, 1].filter((i) => i < players.length);
      return (
        <Frame>
          {/* A soft courtside spotlight behind the jerseys. */}
          <div
            style={{
              position: "absolute",
              right: -80,
              top: -40,
              width: 760,
              height: 700,
              display: "flex",
              backgroundImage: "radial-gradient(closest-side, rgba(245,158,11,0.16), rgba(245,158,11,0))",
            }}
          />
          <div style={{ display: "flex", flex: 1, alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", width: 520, marginTop: -40 }}>
              <Label>Courtside GM</Label>
              <Big size={74}>Draft 5 legends. Outbid your friends.</Big>
              <Sub>Free NBA draft game · Play now</Sub>
            </div>
            <div style={{ display: "flex", position: "relative", width: 580, height: 460, marginLeft: -10 }}>
              {order.map((i) => {
                const p = players[i];
                const f = fan[i];
                return (
                  <div
                    key={p.id}
                    style={{
                      position: "absolute",
                      left: f.left,
                      top: f.top,
                      width: f.size,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      transform: `rotate(${f.rotate}deg)`,
                    }}
                  >
                    <Jersey
                      teams={p.teams}
                      name={p.name}
                      season={kitSeason(p)}
                      number={jerseyNumber(p)}
                      size={f.size}
                      shadow
                    />
                    <div
                      style={{
                        display: "flex",
                        marginTop: -f.size * 0.08,
                        padding: "4px 14px",
                        borderRadius: 999,
                        background: "rgba(10,10,10,0.85)",
                        // Side tags shrink for long names so they clear the middle jersey.
                        fontSize: i === 1 ? 34 : lastName(p.name).length > 7 ? 21 : 26,
                        fontWeight: 800,
                        color: "#f5f5f5",
                      }}
                    >
                      {lastName(p.name)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <Cta>Play free</Cta>
        </Frame>
      );
    }
    case "invite": {
      const group = Boolean(d.size);
      return (
        <Frame>
          <div style={{ display: "flex", flex: 1, alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", width: 760 }}>
              <Label>
                {group ? `${d.size}-GM draft` : "Head-to-head"}
                {d.live ? " · Live" : ""}
              </Label>
              <Big size={96}>{group ? `${d.host} wants you in the draft` : `${d.host} challenged you`}</Big>
              <Sub>
                {catName(d.category)} · {group ? `${d.filled ?? 1} of ${d.size} seats filled` : formatName(d.format)}
              </Sub>
            </div>
            <div style={{ display: "flex", marginLeft: 40 }}>
              <Jersey number="?" size={300} mystery />
            </div>
          </div>
          <Cta>{group ? "Take a seat" : "Accept the challenge"}</Cta>
        </Frame>
      );
    }
    case "duel-final":
      return (
        <Frame>
          <Label>Head-to-head · {catName(d.category)}</Label>
          <Big size={84}>{`${d.winner} beat ${d.loser} ${d.score}`}</Big>
          <div style={{ display: "flex", marginTop: 10 }}>
            <Lineup ids={d.lineup} category={d.category} size={190} />
          </div>
          <Cta>Run it back</Cta>
        </Frame>
      );
    case "result":
      return (
        <Frame>
          <Label>
            {catName(d.category)} · vs {d.opponent}
          </Label>
          <Big size={110}>{`${d.won ? "Won" : "Lost"} ${d.score}`}</Big>
          <div style={{ display: "flex", marginTop: 6 }}>
            <Lineup ids={d.lineup} category={d.category} size={190} />
          </div>
          <Cta>Beat my lineup</Cta>
        </Frame>
      );
    case "challenge":
      return (
        <Frame>
          <Label>Weekly challenge · {catName(d.category)}</Label>
          <Big size={104}>{`#${d.rank} of ${d.of} this week`}</Big>
          <Sub>{`${d.score} · power ${d.rating} · same draft for everyone`}</Sub>
          <div style={{ display: "flex", marginTop: 0 }}>
            <Lineup ids={d.lineup} category={d.category} size={160} />
          </div>
          <Cta>Beat me</Cta>
        </Frame>
      );
    case "group-final":
      return (
        <Frame>
          <Label>
            {d.size}-GM draft · {catName(d.category)}
          </Label>
          <Big size={d.who ? 92 : 104}>
            {d.who
              ? `${d.who} won a ${d.size}-GM draft`
              : d.place === 1
                ? `Won a ${d.size}-GM draft`
                : `Finished ${ordinal(d.place)} of ${d.size}`}
          </Big>
          {d.place !== 1 && d.champion ? <Sub>{`${d.champion} took the title`}</Sub> : null}
          <div style={{ display: "flex", marginTop: d.place !== 1 && d.champion ? 0 : 10 }}>
            <Lineup ids={d.lineup} category={d.category} size={d.place !== 1 && d.champion ? 160 : 190} />
          </div>
          <Cta>Get in the next one</Cta>
        </Frame>
      );
    case "beat-my-lineup":
      return (
        <Frame>
          <Label>{catName(d.category)} · Challenge</Label>
          <Big size={84}>{`${d.creator} ${d.won ? "won" : "lost"} ${d.score} — beat their lineup?`}</Big>
          <Sub>Power {d.rating} · same player pool for you</Sub>
          <div style={{ display: "flex", marginTop: 6 }}>
            <Lineup ids={d.lineup} category={d.category} size={160} />
          </div>
          <Cta>Accept challenge</Cta>
        </Frame>
      );
  }
}

async function fonts() {
  // Literal URLs, so the bundler ships the font files with the edge function.
  const [w500, w800, w900] = await Promise.all([
    fetch(new URL("./inter-latin-500-normal.woff", import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL("./inter-latin-800-normal.woff", import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL("./inter-latin-900-normal.woff", import.meta.url)).then((r) => r.arrayBuffer()),
  ]);
  return [
    { name: "Inter", data: w500, weight: 500 as const, style: "normal" as const },
    { name: "Inter", data: w800, weight: 800 as const, style: "normal" as const },
    { name: "Inter", data: w900, weight: 900 as const, style: "normal" as const },
  ];
}

export const CARD_SIZE = { width: 1200, height: 630 };

export async function renderCard(data: CardData): Promise<ImageResponse> {
  return new ImageResponse(<Card {...data} />, { ...CARD_SIZE, fonts: await fonts() });
}

/** Parses the public share link's query string into a card (results only). */
export function cardFromParams(q: URLSearchParams): CardData {
  const lineup = (q.get("p") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 5);
  const cat = (q.get("c") ?? "").slice(0, 32);
  const clip = (s: string | null, n = 24) => (s ?? "").replace(/[\u0000-\u001f]/g, "").slice(0, n);
  switch (q.get("k")) {
    case "result":
      return {
        kind: "result",
        won: q.get("w") === "1",
        score: clip(q.get("s"), 5),
        opponent: clip(q.get("o")) || "CPU",
        category: cat,
        lineup,
      };
    case "challenge":
      return {
        kind: "challenge",
        rank: Math.max(1, Number(q.get("r")) || 1),
        of: Math.max(1, Number(q.get("n")) || 1),
        score: clip(q.get("s"), 8),
        rating: clip(q.get("t"), 5),
        category: cat,
        lineup,
      };
    case "group":
      return {
        kind: "group-final",
        place: Math.max(1, Number(q.get("r")) || 1),
        size: Math.min(8, Math.max(3, Number(q.get("n")) || 3)),
        category: cat,
        lineup,
        champion: clip(q.get("o")) || undefined,
      };
    default:
      return { kind: "default" };
  }
}
