import { useId, type ReactNode } from "react";
import { JERSEY_PATH } from "@/domain/players/jerseyColors";
import { contrast } from "@/domain/progression/courtPaint";
import { GRADIENT, NAME_MARK, type JerseyKit } from "@/domain/progression/jerseyKits";
import { DEFAULT_JERSEY_FONT, type JerseyFont } from "@/domain/progression/jerseyFonts";

const W = "#FFFFFF";
const K = "#111111";
/** A jersey font's family (src/app/fonts/jerseyFonts.ts defines the variables). */
const fontFamily = (font: JerseyFont) => `var(--font-jersey-${font}), ui-sans-serif, system-ui, sans-serif`;

/** The outline layers' stroke widths: each shows half of (outline - fill) round the letters, a thin edge. */
const WORD_OUTLINE = 1.2;
const NUMBER_OUTLINE = 2.4;
/** The fill layers' own stroke, which thickens every letter; kept thin so the lettering reads light. */
const WORD_FILL = 0.3;
const NUMBER_FILL = 0.6;

type Arc = { d: string; length: number };
/** A word's arc (a quadratic curve from a over c to b) and its length, so a squeezed word can be centered on it. */
function arc(a: [number, number], c: [number, number], b: [number, number]): Arc {
  let length = 0;
  let [px, py] = a;
  for (let i = 1; i <= 64; i++) {
    const t = i / 64;
    const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0];
    const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1];
    length += Math.hypot(x - px, y - py);
    [px, py] = [x, y];
  }
  return { d: `M${a[0]} ${a[1]} Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`, length };
}
/** The arc the word sits on, over the number. */
const ARC = arc([27, 47], [50, 33], [73, 47]);
/** In the ring, only the jersey's top two thirds show, so the word and number sit higher. */
const DISC_ARC = arc([29, 40], [50, 29], [71, 40]);

/**
 * A locker jersey (src/domain/progression/jerseyKits) at one tier: its colors and pattern, the word arched over
 * the number (a team name, EAST or WEST, or the GM's own name on Premium) and the number, both in the kit's font
 * (jerseyFonts) with a thin outline. A Premium jersey's gradient runs side to side through the whole jersey, every part showing
 * the color where it sits. A word whose letters and outline both vanish into the jersey turns white or black, with
 * its own color as the outline. `disc`: the jersey stands in a spotlight on a dark floor (an avatar's picture).
 */
export default function JerseyArt({
  kit,
  number,
  name,
  disc = false,
  className = "",
  label,
}: {
  kit: JerseyKit;
  /** The number on the front; empty for none (a teammate beside the GM in the showcase). */
  number: string;
  /** The GM's name, for a Premium jersey's arched word. */
  name?: string | null;
  disc?: boolean;
  className?: string;
  /** What the picture is, for screen readers. */
  label?: string;
}) {
  const id = useId().replace(/:/g, "");
  const grad = `url(#${id}g)`;
  const paint = (c: string | undefined) => (c === GRADIENT ? grad : c);
  const word = kit.word === NAME_MARK ? (name ?? "").toUpperCase().slice(0, 16) : kit.word;
  const n = number.slice(0, 2);
  const family = fontFamily(kit.font ?? DEFAULT_JERSEY_FONT);
  const art: ReactNode[] = [];
  const accent = paint(kit.accent ?? kit.inner ?? kit.trim);
  const premium = kit.trim === GRADIENT;
  switch (kit.pattern) {
    case "panels":
      art.push(
        premium ? (
          <path key="p" d="M17 28h12v66H17zM71 28h12v66H71z" fill={accent} />
        ) : (
          <path key="p" d="M18 30h8v62h-8zM74 30h8v62h-8z" fill={accent} />
        ),
      );
      break;
    case "halftone": {
      const dots: string[] = [];
      for (let y = premium ? 30 : 58; y < 96; y += 3.4)
        for (let x = 18; x < 84; x += 3.4) {
          const r = Math.max(0, (y - (premium ? 30 : 56)) / (premium ? 66 : 38)) * 1.7;
          const cx = x + (Math.round(y / 3.4) % 2 ? 1.7 : 0);
          if (r > 0.2)
            dots.push(
              `M${(cx - r).toFixed(2)} ${y.toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0`,
            );
        }
      art.push(<path key="h" d={dots.join("")} fill={accent} />);
      break;
    }
    case "band":
      art.push(<rect key="b" x="0" y="50" width="100" height="27" fill={accent} />);
      if (!premium) art.push(<path key="bl" d="M0 48h100v1.6H0zM0 77.4h100v1.6H0z" fill={W} />);
      break;
    case "sash":
      art.push(<path key="s" d="M12 82 L88 32 L88 46 L12 96 Z" fill={accent} />);
      break;
    case "pins": {
      const xs: string[] = [];
      for (let x = 26; x < 76; x += 4.4) xs.push(`M${x.toFixed(1)} 0h.9v100h-.9z`);
      art.push(<path key="pin" d={xs.join("")} fill={accent} opacity={premium ? 0.4 : 0.6} />);
      break;
    }
    case "zig":
      [80, 86, 92].forEach((y, i) =>
        art.push(
          <path
            key={`z${i}`}
            d={`M0 ${y} ${Array.from({ length: 13 }, (_, j) => `L${j * 8 + 8} ${j % 2 ? y : y - 6}`).join(" ")} V100 H0 Z`}
            fill={[accent, paint(kit.trim), paint(kit.inner ?? kit.trim)][i]}
          />,
        ),
      );
      break;
    case "flames":
      art.push(
        <path
          key="f"
          d="M18 92 Q24 70 20 50 Q30 62 28 40 Q36 60 34 92 Z M82 92 Q76 70 80 50 Q70 62 72 40 Q64 60 66 92 Z"
          fill={accent}
        />,
        <path
          key="f2"
          d="M18 92 Q24 76 22 62 Q28 72 28 56 Q32 72 30 92 Z M82 92 Q76 76 78 62 Q72 72 72 56 Q68 72 70 92 Z"
          fill={paint(kit.trim)}
        />,
      );
      break;
    case "stars":
      art.push(
        <path
          key="st"
          d={[32, 44, 56, 68]
            .map((x) => `M${x} 84.8 l.66 1.54h1.54l-1.21.99.44 1.54-1.43-.88-1.43.88.44-1.54-1.21-.99h1.54z`)
            .join("")}
          fill={accent}
        />,
      );
      break;
    case "flag":
      art.push(<path key="fl" d="M0 40h100v5H0zM0 79h100v5H0z" fill={accent} />);
      break;
  }

  // Readable: with a thin outline, the letters themselves must stand out on what's behind them (the word 4.5:1, the
  // number alike: 4.5:1); if they don't, they turn white or black and their own color becomes the outline. Letters
  // whose outline is about their own color run together into a blob: they get a white or black outline.
  const bodyColor = kit.body === GRADIENT ? (kit.gradient?.[0] ?? K) : kit.body;
  const bandColor = kit.accent ?? kit.inner ?? kit.trim;
  const behindNumber = kit.pattern === "band" && bandColor !== GRADIENT ? bandColor : bodyColor;
  const apart = (fill: string, outline: string): [string, string] =>
    contrast(fill, outline) >= 1.6 ? [fill, outline] : [fill, contrast(W, fill) >= contrast(K, fill) ? W : K];
  const readable = (fill: string, outline: string, behind: string, needed: number): [string, string] => {
    if (fill === GRADIENT || outline === GRADIENT) return [fill, outline];
    if (contrast(fill, behind) >= needed) return apart(fill, outline);
    return [contrast(W, behind) >= contrast(K, behind) ? W : K, fill];
  };
  const [wordFill, wordOutline] = readable(kit.wordColor, kit.wordOutline, bodyColor, 4.5);
  const [numFill, numOutline] = readable(kit.num, kit.numOutline, behindNumber, 4.5);
  const wordSize = word && word.length > 8 ? 7 : 9;
  // A long word is squeezed to a set length. Safari stretches textLength from the anchor rather than around it, so a
  // squeezed word starts where it must to be centered instead of being anchored in the middle.
  const path = disc ? DISC_ARC : ARC;
  const fitted = word && word.length > 7 ? Math.min(44, word.length * 6.2) : null;
  const place = fitted
    ? {
        startOffset: (path.length - fitted) / 2,
        textLength: fitted,
        lengthAdjust: "spacingAndGlyphs",
      }
    : { startOffset: "50%" };
  // Without a word, the number sits in the middle of the body below the armholes.
  const numY = disc ? (word ? 56 : 50) : word ? 68 : 66;
  // One size whatever the number's length: a single digit stands as tall as two.
  const numSize = disc ? (word ? 22 : 27) : word ? 25 : 31;

  const svg = (
    <svg
      viewBox="8 4 84 94"
      // In the disc: the top two thirds of the jersey, the rest below the ring.
      className={disc ? "absolute left-1/2 top-[4%] h-[140%] w-[125%] -translate-x-1/2" : className}
      role="img"
      aria-label={label}
      overflow="visible"
    >
      <defs>
        <clipPath id={`${id}c`}>
          <path d={JERSEY_PATH} />
        </clipPath>
        {kit.gradient && (
          <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1="18" y1="50" x2="82" y2="50">
            {kit.gradient.map((c, i) => (
              <stop key={i} offset={i / Math.max(1, kit.gradient!.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        )}
        {word && <path id={`${id}a`} d={path.d} />}
      </defs>
      <path d={JERSEY_PATH} fill={paint(kit.body)} />
      <g clipPath={`url(#${id}c)`}>{art}</g>
      <path
        d={JERSEY_PATH}
        fill="none"
        stroke={paint(kit.trim)}
        strokeWidth={kit.inner && !premium ? 5 : 3.6}
        strokeLinejoin="round"
      />
      {kit.inner && !premium && (
        <path d={JERSEY_PATH} fill="none" stroke={kit.inner} strokeWidth="1.8" strokeLinejoin="round" />
      )}
      {word && (
        <g
          style={{ fontFamily: family }}
          fontSize={wordSize}
          letterSpacing=".05em"
          textAnchor={fitted ? "start" : "middle"}
        >
          <text fill={paint(wordOutline)} stroke={paint(wordOutline)} strokeWidth={WORD_OUTLINE} strokeLinejoin="round">
            <textPath href={`#${id}a`} {...place}>
              {word}
            </textPath>
          </text>
          <text fill={paint(wordFill)} stroke={paint(wordFill)} strokeWidth={WORD_FILL}>
            <textPath href={`#${id}a`} {...place}>
              {word}
            </textPath>
          </text>
        </g>
      )}
      {n && (
        <g style={{ fontFamily: family }} fontSize={numSize} textAnchor="middle" dominantBaseline="middle">
          <text
            x="50"
            y={numY}
            fill={paint(numOutline)}
            stroke={paint(numOutline)}
            strokeWidth={NUMBER_OUTLINE}
            strokeLinejoin="round"
          >
            {n}
          </text>
          <text
            x="50"
            y={numY}
            fill={paint(numFill)}
            stroke={paint(numFill)}
            strokeWidth={NUMBER_FILL}
            strokeLinejoin="round"
          >
            {n}
          </text>
        </g>
      )}
    </svg>
  );
  if (!disc) return svg;
  return (
    <span
      className={`relative block overflow-hidden rounded-full ${className}`}
      style={{
        // A spotlight from above: a cone of warm light on a dark floor.
        background:
          "radial-gradient(ellipse 62% 70% at 50% -8%, rgba(255,242,210,.85), rgba(255,236,190,.32) 45%, rgba(255,236,190,.06) 70%, transparent 80%), radial-gradient(circle at 50% 100%, #2b2b2b, #080808 72%)",
        boxShadow: "inset 0 0 0 1px #0a0a0a",
      }}
    >
      {svg}
      {/* The light falling on the jersey's shoulders, fading down it. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse 70% 55% at 50% 0%, rgba(255,246,220,.22), transparent 75%)" }}
      />
    </span>
  );
}
