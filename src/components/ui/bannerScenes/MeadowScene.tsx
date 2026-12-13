import type { CSSProperties } from "react";
import SceneStage, { rand, Wide } from "./SceneStage";

const CSS = `
@keyframes md-sway{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@keyframes md-fly{0%,100%{transform:translate(0,0);opacity:.2}25%{opacity:1}50%{transform:translate(var(--dx),var(--dy));opacity:.3}75%{opacity:1}}
@keyframes md-cross{from{transform:translate(-220px,0)}to{transform:translate(620px,0)}}
@keyframes md-wing{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.2)}}
@keyframes md-bob{0%,100%{transform:translateY(-3px)}50%{transform:translateY(3px)}}
@keyframes md-petal{0%{transform:translate(0,-6px) rotate(0)}100%{transform:translate(120px,60px) rotate(540deg)}}
`;

/** Meadow Drift: grass swaying (II), fireflies (III), butterflies (IV), petals on the breeze (V). */
export default function MeadowScene({ layers }: { layers: number }) {
  return (
    <SceneStage css={CSS}>
      {layers >= 1 && (
        <Wide>
          {Array.from({ length: 80 }, (_, i) => {
            const x = i * 5 + rand(i, 1) * 4;
            const h = 6 + rand(i, 2) * 8;
            return (
              <path
                key={i}
                d={`M${x} 50 Q${x - 1} ${50 - h / 2} ${x + 1.5} ${50 - h}`}
                stroke={i % 3 ? "#4ADE80" : "#86EFAC"}
                strokeWidth={1}
                fill="none"
                strokeLinecap="round"
                style={{
                  transformBox: "fill-box",
                  transformOrigin: "50% 100%",
                  animation: `md-sway ${2 + rand(i, 3)}s ease-in-out ${-rand(i, 4) * 3}s infinite`,
                }}
              />
            );
          })}
        </Wide>
      )}
      {layers >= 2 && (
        <Wide>
          {Array.from({ length: 16 }, (_, i) => (
            <circle
              key={i}
              cx={rand(i, 5) * 400}
              cy={10 + rand(i, 6) * 28}
              r={0.9}
              fill="#FEF08A"
              style={
                {
                  "--dx": `${(rand(i, 7) - 0.5) * 16}px`,
                  "--dy": `${(rand(i, 8) - 0.5) * 10}px`,
                  filter: "drop-shadow(0 0 2px #FDE047)",
                  animation: `md-fly ${2.5 + rand(i, 9) * 2}s ease-in-out ${-rand(i, 10) * 4}s infinite`,
                } as CSSProperties
              }
            />
          ))}
        </Wide>
      )}
      {layers >= 3 &&
        [0, 1, 2].map((k) => (
          <g key={k} transform={`translate(0 ${12 + k * 9})`}>
            <g style={{ animation: `md-cross ${20 + k * 3}s linear ${-k * 7}s infinite` }}>
              <g style={{ animation: `md-bob ${1.4 + k * 0.3}s ease-in-out infinite` }}>
                <g
                  style={{
                    animation: "md-wing .28s ease-in-out infinite",
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                >
                  <path
                    d="M0 0 C-3 -4 -6 -2 -4 1 C-6 3 -3 5 0 1 C3 5 6 3 4 1 C6 -2 3 -4 0 0Z"
                    fill={["#F472B6", "#FDE047", "#A78BFA"][k]}
                  />
                </g>
              </g>
            </g>
          </g>
        ))}
      {layers >= 4 && (
        <Wide>
          {Array.from({ length: 16 }, (_, i) => (
            <ellipse
              key={i}
              cx={-60 + rand(i, 11) * 400}
              cy={0}
              rx={1.4}
              ry={0.8}
              fill={i % 2 ? "#FBCFE8" : "#FFFFFF"}
              style={{ animation: `md-petal ${3.5 + rand(i, 12) * 2}s linear ${-rand(i, 13) * 5}s infinite` }}
            />
          ))}
        </Wide>
      )}
    </SceneStage>
  );
}
