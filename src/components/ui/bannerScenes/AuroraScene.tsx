import type { CSSProperties } from "react";
import SceneStage, { rand, Wide } from "./SceneStage";

const CSS = `
@keyframes au-wave{0%,100%{transform:translateX(0) scaleY(1)}50%{transform:translateX(-20px) scaleY(1.25)}}
@keyframes au-twinkle{0%,100%{opacity:.2}50%{opacity:1}}
@keyframes au-snow{0%{transform:translate(0,-4px)}100%{transform:translate(var(--dx),56px)}}
@keyframes au-pulse{0%,100%{opacity:.75}50%{opacity:1}}
`;

/** Aurora: northern lights rippling (II), stars (III), snow falling (IV), snowy peaks and pines below (V). */
export default function AuroraScene({ layers }: { layers: number }) {
  return (
    <SceneStage css={CSS}>
      <defs>
        <linearGradient id="au-curtain" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#34D399" stopOpacity=".7" />
          <stop offset=".5" stopColor="#22D3EE" stopOpacity=".35" />
          <stop offset="1" stopColor="#A78BFA" stopOpacity="0" />
        </linearGradient>
      </defs>
      {layers >= 2 && (
        <Wide>
          {Array.from({ length: 36 }, (_, i) => (
            <circle
              key={i}
              cx={rand(i, 1) * 400}
              cy={rand(i, 2) * 30}
              r={0.4 + rand(i, 3) * 0.4}
              fill="#FFFFFF"
              style={{ animation: `au-twinkle ${1.4 + rand(i, 4) * 2}s ease-in-out ${-rand(i, 5) * 3}s infinite` }}
            />
          ))}
        </Wide>
      )}
      {layers >= 1 &&
        [0, 1, 2].map((k) => (
          <g key={k} style={{ animation: `au-pulse ${3 + k}s ease-in-out infinite` }}>
            <path
              d={`M-420 ${32 - k * 4} ${Array.from({ length: 32 }, (_, i) => `Q${i * 40 - 400} ${18 - k * 3 + (i % 2 ? 8 : -6)} ${i * 40 - 380} ${30 - k * 4}`).join(" ")} L860 ${32 - k * 4} L860 -4 L-420 -4Z`}
              fill="url(#au-curtain)"
              opacity={0.55 - k * 0.1}
              style={{
                transformBox: "fill-box",
                transformOrigin: "50% 100%",
                animation: `au-wave ${5 + k * 1.5}s ease-in-out ${-k}s infinite`,
                filter: "blur(1.5px)",
              }}
            />
          </g>
        ))}
      {layers >= 3 && (
        <Wide>
          {Array.from({ length: 30 }, (_, i) => (
            <circle
              key={i}
              cx={rand(i, 6) * 400}
              cy={0}
              r={0.5 + rand(i, 7) * 0.5}
              fill="#F8FAFC"
              style={
                {
                  "--dx": `${(rand(i, 8) - 0.5) * 16}px`,
                  animation: `au-snow ${4 + rand(i, 9) * 3}s linear ${-rand(i, 10) * 7}s infinite`,
                } as CSSProperties
              }
            />
          ))}
        </Wide>
      )}
      {layers >= 4 && (
        <g>
          <path
            d="M-400 50 L-370 38 L-345 44 L-310 30 L-280 42 L-240 34 L-200 46 L-160 32 L-130 40 L-90 28 L-50 42 L-20 36 L0 40 L30 38 L55 44 L90 30 L120 42 L160 34 L200 46 L240 32 L270 40 L310 28 L350 42 L380 36 L400 40 L430 38 L455 44 L490 30 L520 42 L560 34 L600 46 L640 32 L670 40 L710 28 L750 42 L780 36 L800 40 L800 50Z"
            fill="#0F172A"
          />
          <path
            d="M90 30 L84 33 L90 32.5 L95 33Z M240 32 L234 35 L240 34.5 L245 35Z M310 28 L303 31.5 L310 31 L316 32Z"
            fill="#E2E8F0"
          />
          {Array.from({ length: 54 }, (_, i) => {
            const x = -392 + i * 22 + rand(i, 11) * 8;
            const h = 6 + rand(i, 12) * 5;
            return <path key={i} d={`M${x} 50 L${x - 2.6} 50 L${x} ${50 - h} L${x + 2.6} 50Z`} fill="#022C22" />;
          })}
        </g>
      )}
    </SceneStage>
  );
}
