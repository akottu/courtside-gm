import type { CSSProperties } from "react";
import SceneStage, { rand } from "./SceneStage";

const CSS = `
@keyframes ar-ticker{to{transform:translateX(-200px)}}
@keyframes ar-laser{0%,100%{transform:rotate(var(--a))}50%{transform:rotate(var(--b))}}
@keyframes ar-burst{0%{transform:scale(.1);opacity:0}8%{opacity:1}60%{transform:scale(1);opacity:.9}100%{transform:scale(1.15);opacity:0}}
@keyframes ar-jet{0%,100%{transform:scaleY(.2);opacity:0}10%{transform:scaleY(1.1);opacity:1}35%{transform:scaleY(.9);opacity:.9}55%{transform:scaleY(.2);opacity:0}}
`;

const TICKER = "★ GAME NIGHT ★ COURTSIDE GM ★ ON THE CLOCK ";

/** Arena Lights: the LED ribbon board scrolling (II), lasers (III), fireworks overhead (IV), flame jets (V). */
export default function ArenaScene({ layers }: { layers: number }) {
  return (
    <SceneStage css={CSS}>
      {layers >= 1 && (
        <g>
          <rect x={-400} y={44} width={1200} height={6} fill="#020617" opacity={0.85} />
          <g style={{ animation: "ar-ticker 8s linear infinite" }}>
            {[-2, -1, 0, 1, 2, 3, 4].map((k) => (
              <text
                key={k}
                x={k * 200}
                y={49}
                fontSize={4.6}
                fontWeight={800}
                letterSpacing={0.6}
                fill="#FDE68A"
                fontFamily="ui-monospace, monospace"
                textLength={200}
              >
                {TICKER}
              </text>
            ))}
          </g>
        </g>
      )}
      {layers >= 2 &&
        [
          [40, "#22D3EE", "-70deg", "-20deg"],
          [360, "#E879F9", "-160deg", "-110deg"],
          [200, "#A3E635", "-120deg", "-60deg"],
        ].map(([x, color, a, b], i) => (
          <g key={i} transform={`translate(${x} 44)`}>
            <path
              d="M0 -0.3 L120 -1 L120 1 L0 0.3Z"
              fill={color as string}
              opacity={0.6}
              style={
                {
                  "--a": a,
                  "--b": b,
                  mixBlendMode: "screen",
                  filter: `drop-shadow(0 0 1.5px ${color})`,
                  animation: `ar-laser ${2.2 + i * 0.5}s ease-in-out ${-i * 0.7}s infinite`,
                } as CSSProperties
              }
            />
          </g>
        ))}
      {layers >= 3 &&
        Array.from({ length: 5 }, (_, i) => (
          <g key={i} transform={`translate(${70 + i * 66 + rand(i, 1) * 20} ${12 + rand(i, 2) * 10})`}>
            <g
              style={{
                animation: `ar-burst ${1.8 + rand(i, 3)}s ease-out ${-rand(i, 4) * 2.5}s infinite`,
                transformBox: "fill-box",
                transformOrigin: "center",
              }}
            >
              {Array.from({ length: 12 }, (_, j) => (
                <line
                  key={j}
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={-9}
                  transform={`rotate(${j * 30})`}
                  stroke={["#F472B6", "#FDE047", "#60A5FA", "#FFFFFF", "#34D399"][i]}
                  strokeWidth={0.6}
                  strokeLinecap="round"
                  strokeDasharray="1 2"
                />
              ))}
            </g>
          </g>
        ))}
      {layers >= 4 &&
        [10, 120, 280, 390].map((x, i) => (
          <g key={i} transform={`translate(${x} 44)`}>
            <path
              d="M0 0 C-4 0 -4 -14 0 -26 C4 -14 4 0 0 0Z"
              fill="url(#ar-flame)"
              style={{
                transformBox: "fill-box",
                transformOrigin: "50% 100%",
                animation: `ar-jet 2.4s ease-out ${-i * 0.6}s infinite`,
                filter: "drop-shadow(0 0 3px #F97316)",
              }}
            />
          </g>
        ))}
      <defs>
        <linearGradient id="ar-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#FFF7D6" />
          <stop offset=".3" stopColor="#FDE047" />
          <stop offset=".7" stopColor="#F97316" />
          <stop offset="1" stopColor="#DC2626" stopOpacity="0" />
        </linearGradient>
      </defs>
    </SceneStage>
  );
}
