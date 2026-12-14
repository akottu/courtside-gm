import type { CSSProperties } from "react";
import SceneStage, { rand, Wide } from "./SceneStage";

const CSS = `
@keyframes lv-pulse{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes lv-bubble{0%{transform:scale(0);opacity:0}15%{opacity:1}80%{transform:scale(1);opacity:1}100%{transform:scale(1.35);opacity:0}}
@keyframes lv-ember{0%{transform:translate(0,0);opacity:0}15%{opacity:1}100%{transform:translate(var(--dx),-60px);opacity:0}}
@keyframes lv-flow{to{transform:translateX(-200px)}}
`;

/** Lava Drift: magma veins glowing through (II), bubbles popping (III), embers rising (IV), a river of lava (V). */
export default function LavaScene({ layers }: { layers: number }) {
  return (
    <SceneStage css={CSS}>
      <defs>
        <linearGradient id="lv-river" x1="0" y1="0" x2="1" y2="0">
          {[0, 0.25, 0.5, 0.75, 1].map((o, i) => (
            <stop key={i} offset={o} stopColor={i % 2 ? "#FDE047" : "#F97316"} />
          ))}
        </linearGradient>
      </defs>
      {layers >= 1 && (
        <Wide>
          <g style={{ animation: "lv-pulse 2.6s ease-in-out infinite", filter: "drop-shadow(0 0 2px #F97316)" }}>
            {[
              "M0 44 L40 38 L70 42 L110 33 L150 39 L190 30 L230 37 L270 31 L310 40 L350 34 L400 41",
              "M60 50 L80 41 L95 46 M200 50 L215 37 L240 33 M300 50 L320 40 L345 44",
            ].map((d, i) => (
              <path key={i} d={d} stroke="#FDBA74" strokeWidth={i ? 0.8 : 1.2} fill="none" />
            ))}
          </g>
        </Wide>
      )}
      {layers >= 2 && (
        <Wide>
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx={20 + i * 32 + rand(i, 1) * 14}
              cy={42 + rand(i, 2) * 5}
              r={2 + rand(i, 3) * 2.5}
              fill="#FB923C"
              stroke="#FEF08A"
              strokeWidth={0.5}
              style={{
                transformBox: "fill-box",
                transformOrigin: "center",
                animation: `lv-bubble ${1.6 + rand(i, 4)}s ease-out ${-rand(i, 5) * 2.6}s infinite`,
              }}
            />
          ))}
        </Wide>
      )}
      {layers >= 3 && (
        <Wide>
          {Array.from({ length: 26 }, (_, i) => (
            <circle
              key={i}
              cx={rand(i, 6) * 400}
              cy={48}
              r={0.7 + rand(i, 7) * 0.6}
              fill={i % 3 ? "#FDBA74" : "#FEF08A"}
              style={
                {
                  "--dx": `${(rand(i, 8) - 0.5) * 30}px`,
                  animation: `lv-ember ${2 + rand(i, 9) * 2}s linear ${-rand(i, 10) * 4}s infinite`,
                } as CSSProperties
              }
            />
          ))}
        </Wide>
      )}
      {layers >= 4 && (
        <g style={{ filter: "drop-shadow(0 0 3px #F97316)" }}>
          <g style={{ animation: "lv-flow 4s linear infinite" }}>
            <path
              d={`M-400 46 ${Array.from({ length: 70 }, (_, i) => `Q${i * 20 - 390} ${i % 2 ? 43 : 45} ${i * 20 - 380} 44`).join(" ")} L1000 50 L-400 50Z`}
              fill="url(#lv-river)"
              opacity={0.9}
            />
          </g>
        </g>
      )}
    </SceneStage>
  );
}
