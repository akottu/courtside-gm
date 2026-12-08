import type { CSSProperties } from "react";
import type { Court, Floor } from "@/domain/progression/premiumCosmetics";

const FLOORS: Record<Floor, string> = {
  maple:
    "repeating-linear-gradient(0deg,transparent 0 63px,rgba(0,0,0,.10) 63px 64px),repeating-linear-gradient(90deg,#C99A5E 0 18px,#BD8C50 18px 36px,#D1A469 36px 54px)",
  parquet: "repeating-conic-gradient(#A8713F 0 25%,#C99A5E 0 50%) 0 0/28px 28px",
  asphalt: "radial-gradient(rgba(255,255,255,.07) 1px,transparent 1.5px) 0 0/7px 7px,#27272A",
  ebony: "repeating-linear-gradient(90deg,#1C1917 0 18px,#141210 18px 36px,#201C19 36px 54px)",
  neon: "linear-gradient(rgba(34,211,238,.06) 1px,transparent 1px) 0 0/100% 24px,#0B0B1A",
};

/** Whether a "#RRGGBB" color is light enough that white on it won't read. */
function light(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}

/** Just the floor and its lines, filling the nearest positioned box (also the locker's swatches). */
export default function CourtLines({ court, initials }: { court: Court; initials?: string }) {
  const line = court.lines;
  const glow = court.glow ? `0 0 6px ${line}, 0 0 2px ${line}` : undefined;
  const lineStyle: CSSProperties = { borderColor: line, boxShadow: glow };
  const lane = (end: "top" | "bottom"): CSSProperties => ({
    [end]: 0,
    left: "30%",
    right: "30%",
    height: "21%",
    background: court.paint,
    borderStyle: "solid",
    borderWidth: end === "top" ? "0 2px 2px 2px" : "2px 2px 0 2px",
    ...lineStyle,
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
  return (
    <div className="pointer-events-none absolute inset-0" style={{ background: FLOORS[court.floor] }} aria-hidden>
      <div className="absolute" style={arc("top")} />
      <div className="absolute" style={arc("bottom")} />
      <div className="absolute" style={lane("top")} />
      <div className="absolute" style={lane("bottom")} />
      <div
        className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2"
        style={{ background: line, boxShadow: glow }}
      />
      <div
        className="absolute left-1/2 top-1/2 flex aspect-square w-[30%] max-w-[120px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 font-extrabold"
        style={{ ...lineStyle, background: court.center, color: light(court.center) ? "#0A0A0A" : line }}
      >
        {initials && <span className="text-sm">{initials}</span>}
      </div>
      {court.shimmer && (
        <div className="absolute inset-0 overflow-hidden">
          <div className="cosmetic-sweep absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
        </div>
      )}
    </div>
  );
}
