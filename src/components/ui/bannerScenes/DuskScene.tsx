import SceneStage, { rand, Wide } from "./SceneStage";

const CSS = `
@keyframes dk-sun{0%,100%{opacity:.85}50%{opacity:1}}
@keyframes dk-window{0%,40%,100%{opacity:.25}50%,90%{opacity:1}}
@keyframes dk-twinkle{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes dk-shoot{0%{transform:translate(-60px,-10px);opacity:0}5%{opacity:1}30%{transform:translate(260px,30px);opacity:0}100%{transform:translate(260px,30px);opacity:0}}
`;

/** The skyline's buildings: [x, width, height]. */
const BUILDINGS: [number, number, number][] = Array.from({ length: 22 }, (_, i) => [
  i * 18.5,
  12 + Math.round(rand(i, 1) * 8),
  10 + Math.round(rand(i, 2) * 22),
]);

/** Dusk Drift: the sun going down (II), a city skyline (III), stars coming out (IV), shooting stars (V). */
export default function DuskScene({ layers }: { layers: number }) {
  return (
    <SceneStage css={CSS}>
      <defs>
        <radialGradient id="dk-sun">
          <stop offset="0" stopColor="#FEF3C7" />
          <stop offset=".55" stopColor="#FB923C" />
          <stop offset="1" stopColor="#DB2777" stopOpacity="0" />
        </radialGradient>
      </defs>
      {layers >= 3 && (
        <Wide>
          {Array.from({ length: 34 }, (_, i) => (
            <circle
              key={i}
              cx={rand(i, 3) * 400}
              cy={rand(i, 4) * 22}
              r={0.4 + rand(i, 5) * 0.5}
              fill="#FFFFFF"
              style={{ animation: `dk-twinkle ${1.2 + rand(i, 6) * 1.6}s ease-in-out ${-rand(i, 7) * 2}s infinite` }}
            />
          ))}
        </Wide>
      )}
      {layers >= 4 &&
        [0, 1].map((k) => (
          <g key={k} transform={`translate(${60 + k * 140} ${2 + k * 4})`}>
            <path
              d="M0 0 L-24 -4"
              stroke="#FFFFFF"
              strokeWidth={0.9}
              strokeLinecap="round"
              style={{ animation: `dk-shoot ${4.5 + k * 1.3}s linear ${-k * 2.2}s infinite` }}
            />
          </g>
        ))}
      {layers >= 1 && (
        <g style={{ animation: "dk-sun 3s ease-in-out infinite" }}>
          <circle cx={318} cy={50} r={30} fill="url(#dk-sun)" />
          <circle cx={318} cy={50} r={13} fill="#FDE68A" opacity={0.9} />
        </g>
      )}
      {layers >= 2 && (
        <Wide>
          <g>
            {BUILDINGS.map(([x, w, h], i) => (
              <g key={i}>
                <rect x={x} y={50 - h} width={w} height={h} fill="#1E1B4B" />
                {Array.from({ length: Math.floor(h / 6) }, (_, j) => (
                  <rect
                    key={j}
                    x={x + 3 + (j % 2) * (w - 8)}
                    y={50 - h + 3 + j * 5}
                    width={2.2}
                    height={2.2}
                    fill="#FDE68A"
                    style={{
                      animation: `dk-window ${3 + rand(i * 7 + j, 8) * 4}s linear ${-rand(i * 7 + j, 9) * 6}s infinite`,
                    }}
                  />
                ))}
              </g>
            ))}
          </g>
        </Wide>
      )}
    </SceneStage>
  );
}
