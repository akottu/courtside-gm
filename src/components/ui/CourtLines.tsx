import type { CSSProperties } from "react";
import type { CenterShape, Court, Floor, PaintStyle } from "@/domain/progression/premiumCosmetics";

/** Boards run end to end; the seams every few feet. */
const planks = (a: string, b: string, c: string) =>
  `repeating-linear-gradient(0deg,transparent 0 63px,rgba(0,0,0,.10) 63px 64px),repeating-linear-gradient(90deg,${a} 0 18px,${b} 18px 36px,${c} 36px 54px)`;

const FLOORS: Record<Floor, string> = {
  maple: planks("#C99A5E", "#BD8C50", "#D1A469"),
  blonde: planks("#E6C690", "#DDBA80", "#EDD2A2"),
  walnut: planks("#8B5A2B", "#7A4E25", "#946336"),
  cream: planks("#EFE6D0", "#E6DAC0", "#F4EDDC"),
  grey: planks("#A3A3A3", "#949494", "#B0B0B0"),
  parquet: "repeating-conic-gradient(#A8713F 0 25%,#C99A5E 0 50%) 0 0/28px 28px",
  herringbone:
    "linear-gradient(45deg,rgba(0,0,0,.14) 25%,transparent 25% 75%,rgba(0,0,0,.14) 75%) 0 0/22px 22px,linear-gradient(-45deg,rgba(255,255,255,.10) 25%,transparent 25% 75%,rgba(255,255,255,.10) 75%) 0 0/22px 22px,#8A8A8A",
  marble:
    "linear-gradient(115deg,transparent 40%,rgba(120,113,108,.25) 41%,transparent 44%),linear-gradient(35deg,transparent 60%,rgba(120,113,108,.18) 61%,transparent 63%),radial-gradient(ellipse at 30% 20%,rgba(0,0,0,.06),transparent 45%),#F1EFEA",
  asphalt: "radial-gradient(rgba(255,255,255,.07) 1px,transparent 1.5px) 0 0/7px 7px,#27272A",
  ebony: planks("#1C1917", "#141210", "#201C19"),
  neon: "linear-gradient(rgba(34,211,238,.06) 1px,transparent 1px) 0 0/100% 24px,#0B0B1A",
};

/** The lane's paint: its color and second color in the court's pattern. */
function paintOf(style: PaintStyle, paint: string, trim: string): string {
  switch (style) {
    case "gradient":
      return `linear-gradient(180deg,${paint},${trim})`;
    case "stripes":
      return `repeating-linear-gradient(45deg,${paint} 0 9px,${trim} 9px 13px)`;
    case "pinstripes":
      return `repeating-linear-gradient(90deg,${paint} 0 7px,${trim} 7px 8px)`;
    case "checker":
      return `repeating-conic-gradient(${paint} 0 25%,${trim} 0 50%) 0 0/12px 12px`;
    case "honeycomb":
      return `radial-gradient(${trim} 28%,transparent 32%) 0 0/12px 12px,radial-gradient(${trim} 28%,transparent 32%) 6px 6px/12px 12px,${paint}`;
    case "dots":
      return `radial-gradient(${trim} 1.5px,transparent 2px) 0 0/8px 8px,${paint}`;
    case "chevron":
      return `linear-gradient(135deg,${trim} 25%,transparent 25%) -6px 0/12px 12px,linear-gradient(225deg,${trim} 25%,transparent 25%) -6px 0/12px 12px,${paint}`;
    case "rays":
      return `repeating-conic-gradient(from 0deg at 50% 0%,${paint} 0 9deg,${trim} 9deg 18deg)`;
    case "outline":
      return "transparent";
    default:
      return paint;
  }
}

/** Center marks cut from a square (clip-path); the round ones are drawn with a border instead. */
const SHAPES: Partial<Record<CenterShape, string>> = {
  diamond: "polygon(50% 0,100% 50%,50% 100%,0 50%)",
  star: "polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)",
  hex: "polygon(25% 6%,75% 6%,100% 50%,75% 94%,25% 94%,0 50%)",
  shield: "polygon(50% 0,100% 14%,92% 64%,50% 100%,8% 64%,0 14%)",
  crown: "polygon(0 92%,0 22%,25% 50%,50% 8%,75% 50%,100% 22%,100% 92%)",
  mountain: "polygon(0 90%,30% 30%,44% 55%,64% 10%,100% 90%)",
  flame: "polygon(50% 0,68% 28%,84% 20%,92% 58%,76% 96%,24% 96%,8% 58%,20% 32%,34% 44%)",
};

/** The fill of a center mark: patterned for some. */
function centerFill(court: Court): string {
  const { center, trim, lines } = court;
  if (court.centerShape === "sunburst") return `repeating-conic-gradient(${center} 0 10deg,${trim} 10deg 20deg)`;
  if (court.centerShape === "claw")
    return `repeating-linear-gradient(120deg,${center} 0 16%,${trim} 16% 22%,${center} 22% 30%)`;
  if (court.centerShape === "ball")
    return `linear-gradient(90deg,transparent 47%,${trim} 47% 53%,transparent 53%),linear-gradient(0deg,transparent 47%,${trim} 47% 53%,transparent 53%),radial-gradient(circle at 0 50%,transparent 38%,${trim} 38% 43%,transparent 43%),radial-gradient(circle at 100% 50%,transparent 38%,${trim} 38% 43%,transparent 43%),${center}`;
  if (court.centerShape === "flame") return `linear-gradient(0deg,${center},${trim} 70%,${lines})`;
  return center;
}

/** Whether a "#RRGGBB" color is light enough that white on it won't read. */
function light(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}

/**
 * Just the floor and its markings, filling the nearest positioned box (also
 * the locker's swatches): the city band around the edge, a lane at each end
 * in the court's pattern, the arcs, the half-court line and the center mark
 * with the GM's initials.
 */
export default function CourtLines({ court, initials }: { court: Court; initials?: string }) {
  const line = court.lines;
  const glow = court.glow ? `0 0 6px ${line}, 0 0 2px ${line}` : undefined;
  const lineStyle: CSSProperties = { borderColor: line, boxShadow: glow };
  const lane = (end: "top" | "bottom"): CSSProperties => ({
    [end]: 0,
    left: "30%",
    right: "30%",
    height: "21%",
    background: paintOf(court.paintStyle, court.paint, court.trim),
    borderStyle: "solid",
    borderWidth: end === "top" ? "0 2px 2px 2px" : "2px 2px 0 2px",
    borderColor: line,
    // A second stroke inside the lane in the trim color (two-tone paint), or the glow.
    boxShadow:
      glow ?? (court.paintStyle === "outline" ? `inset 0 0 0 3px ${court.trim}` : `inset 0 0 0 2px ${court.trim}`),
  });
  const arc = (end: "top" | "bottom"): CSSProperties => ({
    [end]: 0,
    left: "8%",
    right: "8%",
    height: "34%",
    borderStyle: "solid",
    borderWidth: end === "top" ? "0 2px 2px 2px" : "2px 2px 0 2px",
    borderRadius: end === "top" ? "0 0 50% 50% / 0 0 100% 100%" : "50% 50% 0 0 / 100% 100% 0 0",
    ...lineStyle,
  });
  const shape = SHAPES[court.centerShape];
  const round = !shape;
  // Initials: dark on a light mark, else the line color if it reads, else white.
  const ink = light(court.center) ? "#0A0A0A" : light(line) && court.centerShape !== "sunburst" ? line : W;
  const apron = court.apron;
  return (
    <div className="pointer-events-none absolute inset-0" style={{ background: apron?.color }} aria-hidden>
      {apron && (
        <>
          <span
            className="absolute inset-x-0 top-0 truncate text-center text-3xs font-black uppercase tracking-[0.3em]"
            style={{ color: court.trim === apron.color ? line : court.trim, lineHeight: "14px" }}
          >
            {apron.text}
          </span>
          <span
            className="absolute inset-x-0 bottom-0 truncate text-center text-3xs font-black uppercase tracking-[0.3em]"
            style={{ color: court.trim === apron.color ? line : court.trim, lineHeight: "14px" }}
          >
            {apron.text}
          </span>
        </>
      )}
      <div
        className="absolute overflow-hidden"
        style={{
          inset: apron ? "14px 6px" : 0,
          background: FLOORS[court.floor],
          outline: apron ? `2px solid ${line}` : undefined,
        }}
      >
        <div className="absolute" style={arc("top")} />
        <div className="absolute" style={arc("bottom")} />
        <div className="absolute" style={lane("top")} />
        <div className="absolute" style={lane("bottom")} />
        <div
          className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2"
          style={{ background: line, boxShadow: glow }}
        />
        <div className="absolute left-1/2 top-1/2 aspect-square w-[30%] max-w-[120px] -translate-x-1/2 -translate-y-1/2">
          {round ? (
            <div
              className="flex h-full w-full items-center justify-center rounded-full border-2 font-extrabold"
              style={{
                ...lineStyle,
                background: centerFill(court),
                color: ink,
                boxShadow:
                  court.centerShape === "double"
                    ? `inset 0 0 0 4px ${court.center}, inset 0 0 0 6px ${court.trim}`
                    : glow,
              }}
            >
              {initials && <Initials text={initials} on={court.centerShape} />}
            </div>
          ) : (
            <>
              {/* The line color behind, the mark 2px in from it: a stroke around a clipped shape. */}
              <div className="absolute inset-0" style={{ background: line, clipPath: shape }} />
              <div
                className="absolute inset-[3px] flex items-center justify-center font-extrabold"
                style={{ background: centerFill(court), clipPath: shape, color: ink }}
              >
                {initials && <Initials text={initials} on={court.centerShape} />}
              </div>
            </>
          )}
        </div>
        {court.shimmer && (
          <div className="absolute inset-0 overflow-hidden">
            <div className="cosmetic-sweep absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          </div>
        )}
      </div>
    </div>
  );
}

const W = "#FFFFFF";

/** The initials, on a dark chip where the mark is busy (sunburst, claw, ball). */
function Initials({ text, on }: { text: string; on: CenterShape }) {
  const busy = on === "sunburst" || on === "claw" || on === "ball";
  return (
    <span
      className={`text-sm ${busy ? "rounded bg-black/70 px-1 text-white" : ""} ${on === "crown" || on === "mountain" ? "mt-3" : ""}`}
    >
      {text}
    </span>
  );
}
