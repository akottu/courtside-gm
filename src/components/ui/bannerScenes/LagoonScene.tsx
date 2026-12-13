import type { CSSProperties } from "react";
import SceneStage, { rand, Wide } from "./SceneStage";

const CSS = `
@keyframes lg-drift{to{transform:translateX(-200px)}}
@keyframes lg-bubble{0%{transform:translate(0,0);opacity:0}10%{opacity:.9}100%{transform:translate(var(--dx),-58px);opacity:0}}
@keyframes lg-swim{from{transform:translateX(-240px)}to{transform:translateX(640px)}}
@keyframes lg-tail{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.4)}}
@keyframes lg-glide{from{transform:translate(660px,20px)}to{transform:translate(-280px,26px)}}
@keyframes lg-flap{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.55)}}
`;

/** One fish, facing right, about 8 long around (0, 0). */
function Fish({ color, i }: { color: string; i: number }) {
  return (
    <g>
      <ellipse rx={4} ry={1.7} fill={color} />
      <path
        d="M-3.6 0 L-6.4 -2 L-6.4 2Z"
        fill={color}
        style={{
          transformBox: "fill-box",
          transformOrigin: "100% 50%",
          animation: `lg-tail ${0.3 + (i % 3) * 0.05}s ease-in-out infinite`,
        }}
      />
      <circle cx={2.3} cy={-0.4} r={0.35} fill="#0F172A" />
    </g>
  );
}

/** Lagoon Drift: light rippling through the water (II), bubbles (III), a school of fish (IV), a manta ray (V). */
export default function LagoonScene({ layers }: { layers: number }) {
  return (
    <SceneStage css={CSS}>
      {layers >= 1 && (
        <g opacity={0.35} style={{ animation: "lg-drift 7s linear infinite" }}>
          {[8, 20, 33].map((y, k) => (
            <path
              key={k}
              d={`M-400 ${y} ${Array.from({ length: 70 }, (_, i) => `q10 ${i % 2 ? 4 : -4} 20 0`).join(" ")}`}
              stroke="#CFFAFE"
              strokeWidth={0.9 - k * 0.15}
              fill="none"
            />
          ))}
        </g>
      )}
      {layers >= 2 && (
        <Wide>
          {Array.from({ length: 18 }, (_, i) => (
            <circle
              key={i}
              cx={rand(i, 1) * 400}
              cy={52}
              r={0.8 + rand(i, 2) * 1.2}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth={0.4}
              style={
                {
                  "--dx": `${(rand(i, 3) - 0.5) * 10}px`,
                  animation: `lg-bubble ${2.4 + rand(i, 4) * 2}s linear ${-rand(i, 5) * 4}s infinite`,
                } as CSSProperties
              }
            />
          ))}
        </Wide>
      )}
      {layers >= 3 &&
        Array.from({ length: 7 }, (_, i) => (
          <g key={i} transform={`translate(0 ${14 + (i % 4) * 6 + rand(i, 6) * 3})`}>
            <g style={{ animation: `lg-swim 15s linear ${-i * 0.45 - (i > 3 ? 4.5 : 0)}s infinite` }}>
              <Fish color={i % 2 ? "#FDE047" : "#FB923C"} i={i} />
            </g>
          </g>
        ))}
      {layers >= 4 && (
        <g style={{ animation: "lg-glide 22s linear infinite" }}>
          <g
            style={{
              animation: "lg-flap 1.8s ease-in-out infinite",
              transformBox: "fill-box",
              transformOrigin: "center",
            }}
          >
            <path
              d="M0 0 C6 -2 10 -10 22 -12 C16 -4 14 0 14 2 C14 4 16 8 22 16 C10 14 6 4 0 2 Z"
              transform="scale(-1 1)"
              fill="#0E7490"
              opacity={0.85}
            />
          </g>
          <path d="M0 1 L14 2" stroke="#0E7490" strokeWidth={0.6} opacity={0.85} />
        </g>
      )}
    </SceneStage>
  );
}
