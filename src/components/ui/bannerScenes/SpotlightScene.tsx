import type { CSSProperties } from "react";
import SceneStage, { rand, Wide } from "./SceneStage";

const CSS = `
@keyframes sp-curtain{0%,100%{transform:skewX(0)}50%{transform:skewX(3deg)}}
@keyframes sp-mote{0%,100%{transform:translate(0,0);opacity:.2}50%{transform:translate(var(--dx),-6px);opacity:1}}
@keyframes sp-bulb{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes sp-rays{to{transform:rotate(360deg)}}
`;

/** Spotlight: velvet curtains at either end (II), gold dust in the light (III), marquee bulbs (IV), a starburst (V). */
export default function SpotlightScene({ layers }: { layers: number }) {
  return (
    <>
      <SceneStage css={CSS}>
        <defs>
          <radialGradient id="sp-ray">
            <stop offset="0" stopColor="#FDE68A" stopOpacity=".55" />
            <stop offset="1" stopColor="#FDE68A" stopOpacity="0" />
          </radialGradient>
        </defs>
        {layers >= 4 && (
          <g transform="translate(300 25)">
            <g style={{ animation: "sp-rays 16s linear infinite" }}>
              {Array.from({ length: 12 }, (_, i) => (
                <path key={i} d="M0 0 L-6 -70 L6 -70Z" fill="url(#sp-ray)" transform={`rotate(${i * 30})`} />
              ))}
            </g>
          </g>
        )}
        {layers >= 2 && (
          <Wide>
            {Array.from({ length: 30 }, (_, i) => (
              <circle
                key={i}
                cx={40 + rand(i, 1) * 320}
                cy={6 + rand(i, 2) * 38}
                r={0.4 + rand(i, 3) * 0.5}
                fill="#FDE68A"
                style={
                  {
                    "--dx": `${(rand(i, 4) - 0.5) * 8}px`,
                    animation: `sp-mote ${2.5 + rand(i, 5) * 2.5}s ease-in-out ${-rand(i, 6) * 4}s infinite`,
                  } as CSSProperties
                }
              />
            ))}
          </Wide>
        )}
        {layers >= 3 &&
          [1.6, 48.4].map((y, row) =>
            Array.from({ length: 120 }, (_, i) => (
              <circle
                key={`${row}-${i}`}
                cx={-400 + i * 10}
                cy={y}
                r={1}
                fill="#FEF3C7"
                style={{
                  filter: "drop-shadow(0 0 1.5px #FDE68A)",
                  animation: `sp-bulb .9s linear ${-((i + row) % 3) * 0.3}s infinite`,
                }}
              />
            )),
          )}
      </SceneStage>
      {/* The curtains, at the banner's own edges whatever its width. */}
      {layers >= 1 &&
        [0, 1].map((side) => (
          <div
            key={side}
            className={`banner-motion absolute inset-y-0 w-[7%] ${side ? "right-0" : "left-0"}`}
            style={{
              background: "repeating-linear-gradient(90deg,#450A0A 0,#991B1B 5px,#450A0A 10px)",
              borderTop: "3px solid #D4A017",
              clipPath: side
                ? "polygon(0 0,100% 0,100% 100%,30% 100%,10% 60%)"
                : "polygon(0 0,100% 0,90% 60%,70% 100%,0 100%)",
              transformOrigin: side ? "100% 0" : "0 0",
              animation: "sp-curtain 3.2s ease-in-out infinite",
            }}
          />
        ))}
    </>
  );
}
