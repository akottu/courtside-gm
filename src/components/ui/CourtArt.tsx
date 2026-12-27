import type { CourtLook } from "@/domain/progression/courtStyles";
import {
  ARC_POLY,
  bandInk,
  BOARD_Y,
  firstHex,
  floorBase,
  floorCss,
  FT_DASHES,
  honorInk,
  inkOn,
  L_FT,
  MAPLE,
  pctX,
  pctY,
  RIM_R,
  RIM_Y,
  rimOn,
  THREE,
  W_FT,
} from "@/domain/progression/courtPaint";
import CourtHonors from "./CourtHonors";

/**
 * A court (domain/progression/courtStyles) at one tier, filling the nearest positioned box: the band round it with
 * its name, the floor, and a half court at its true shape with the real markings: the lane (edged once, in its own
 * color only where the real floor has one), the free-throw circle solid outside the lane and dashed inside it, the
 * restricted arc, the lane's hash marks, the three-point line, the hoop, the half-court line, the center circles, and
 * a team's honors. Every line, the rim and the lettering take a color that shows on what's under them (courtPaint).
 * `fit`: the half court spans the box's width (the lineup), or its height, centered (a locker tile). Nothing moves.
 */

const W = "#FFFFFF";

export default function CourtArt({
  look,
  fit = "width",
  mini = false,
}: {
  look: CourtLook;
  fit?: "width" | "height";
  /** A thumbnail (the locker's slot list): a thin band with no lettering, no stripes and no honors. */
  mini?: boolean;
}) {
  const { apron } = look;
  const stripes = mini ? [] : (apron.stripes ?? []);
  const sw = 2;
  const top = (mini ? 4 : 14) + stripes.length * sw;
  const side = (mini ? 3 : 6) + stripes.length * sw;
  const stroke = { stroke: look.lines, strokeWidth: 2, fill: "none", vectorEffect: "non-scaling-stroke" as const };
  const edge = look.keyEdge;
  // Every line has to show on what it's painted over: the floor (or the runway), or the lane.
  const floorHex = floorBase(look);
  const onFloor = inkOn(look.lines, floorHex);
  // The free-throw circle's outer half crosses the runway, where there is one.
  const onRunway = look.runway ? inkOn(look.lines, firstHex(look.runway, floorHex)) : onFloor;
  const onLane = inkOn(look.lines, firstHex(look.key, floorHex));
  const three = inkOn(look.three ?? look.lines, floorHex);
  // The hoop over the paint: what's under the rim (a gradient's first color, a pattern's ground), the rim and
  // backboard in colors that show on it, and a patterned lane's ground inside the rim (no pattern dot in it).
  const patterned = /radial-gradient|repeating/.test(look.key);
  const hexes = look.key.match(/#[0-9a-f]{6}/gi) ?? [];
  const keyBase = hexes[hexes.length - 1];
  const underRim = patterned ? keyBase : hexes[0];
  const rim = rimOn(underRim);
  const board = underRim ? inkOn(W, underRim) : W;
  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{
        background: [
          ...(look.outdoor && look.fence !== false
            ? [
                "repeating-linear-gradient(45deg,rgba(200,205,210,.35) 0 1px,transparent 1px 6px)",
                "repeating-linear-gradient(-45deg,rgba(200,205,210,.35) 0 1px,transparent 1px 6px)",
              ]
            : []),
          ...(apron.texture ? [apron.texture] : []),
          apron.color,
        ].join(","),
        borderRadius: "inherit",
      }}
      aria-hidden
    >
      {!mini && (
        <span
          className="absolute inset-x-0 top-0 truncate text-center text-3xs font-black uppercase tracking-[0.3em]"
          style={{ color: bandInk(apron.ink, apron.color), lineHeight: "14px" }}
        >
          {apron.text}
        </span>
      )}
      <div
        className="absolute overflow-hidden"
        style={{
          inset: `${top}px ${side}px ${side}px`,
          background: floorCss(look),
          borderRadius: mini ? 4 : 10,
          boxShadow: [`0 0 0 2px ${look.lines}`, ...stripes.map((c, i) => `0 0 0 ${2 + (i + 1) * sw}px ${c}`)].join(
            ",",
          ),
        }}
      >
        <div
          className={
            fit === "width"
              ? "absolute inset-x-0 top-0 aspect-[50/47]"
              : "absolute inset-y-0 left-1/2 aspect-[50/47] h-full -translate-x-1/2"
          }
        >
          {/* Paint inside the three-point line (and, on a honeycomb floor, the plain wood there). */}
          {(look.arc || look.floor === "honeycomb") && (
            <div className="absolute inset-0" style={{ clipPath: ARC_POLY, background: look.arc ?? MAPLE }} />
          )}
          {look.runway && (
            <div
              className="absolute"
              style={{ top: pctY(19), left: pctX(17), width: pctX(16), bottom: "-30%", background: look.runway }}
            />
          )}
          {/* The lane, 16 ft wide to the free-throw line 19 ft out: its edge in the edge color where there is one,
              else the line color. */}
          <div
            className="absolute"
            style={{
              top: 0,
              left: pctX(17),
              width: pctX(16),
              height: pctY(19),
              background: look.key,
              border: `${edge ? 3 : 2}px solid ${edge ?? inkOn(look.lines, floorHex)}`,
              borderTop: 0,
            }}
          />
          <svg
            className="absolute inset-0 h-full w-full overflow-visible"
            viewBox={`0 0 ${W_FT} ${L_FT}`}
            preserveAspectRatio="none"
          >
            <path d={THREE} {...stroke} stroke={three} />
            {/* Free-throw circle: solid outside the lane, dashed inside it. */}
            <path d="M19 19 A6 6 0 0 0 31 19" {...stroke} stroke={onRunway} />
            <path d={FT_DASHES} {...stroke} stroke={onLane} />
            {/* Restricted area: 4 ft round the rim, back to the backboard. */}
            <path
              d={`M21 ${BOARD_Y} L21 ${RIM_Y} A4 4 0 0 0 29 ${RIM_Y} L29 ${BOARD_Y}`}
              {...stroke}
              stroke={onLane}
              strokeWidth={1.5}
            />
            {/* Lane hash marks and the blocks. */}
            {[7, 11, 14, 17].flatMap((y) => [
              <line key={`l${y}`} x1={16.2} y1={y} x2={17} y2={y} {...stroke} stroke={onFloor} strokeWidth={1.5} />,
              <line key={`r${y}`} x1={33} y1={y} x2={33.8} y2={y} {...stroke} stroke={onFloor} strokeWidth={1.5} />,
            ])}
            <rect x={16.3} y={8} width={0.7} height={1} fill={onFloor} />
            <rect x={33} y={8} width={0.7} height={1} fill={onFloor} />
            {/* The hoop. */}
            <line
              x1={22}
              y1={BOARD_Y}
              x2={28}
              y2={BOARD_Y}
              stroke={board}
              strokeWidth={1.25}
              vectorEffect="non-scaling-stroke"
            />
            <rect x={24.8} y={BOARD_Y} width={0.4} height={RIM_Y - RIM_R - BOARD_Y} fill={rim} />
            <circle
              cx={25}
              cy={RIM_Y}
              r={RIM_R}
              fill={patterned ? keyBase : "none"}
              stroke={rim}
              strokeWidth={1.25}
              vectorEffect="non-scaling-stroke"
            />
            <line x1={0} y1={L_FT} x2={W_FT} y2={L_FT} {...stroke} stroke={onFloor} />
            {/* Center circles: 6 ft and 2 ft. */}
            <circle cx={25} cy={L_FT} r={6} {...stroke} fill={look.center} />
            <circle cx={25} cy={L_FT} r={2} {...stroke} fill={look.centerRing ?? look.center} />
            {look.honors && !mini && (
              <CourtHonors honors={look.honors} ink={honorInk(look, floorHex)} stripe={floorHex} />
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}
