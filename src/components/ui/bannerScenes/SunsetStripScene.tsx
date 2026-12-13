import SceneStage, { rand } from "./SceneStage";

const CSS = `
@keyframes ss-glow{0%,100%{opacity:.85}50%{opacity:1}}
@keyframes ss-grid{to{transform:translateY(6px)}}
@keyframes ss-palm{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes ss-fly{from{transform:translate(-230px,0)}to{transform:translate(630px,-6px)}}
@keyframes ss-flap{0%,100%{transform:scaleY(1)}50%{transform:scaleY(-.6)}}
`;

/** A palm tree's silhouette, its foot at (0, 0). */
function Palm({ flip }: { flip?: boolean }) {
  return (
    <g transform={flip ? "scale(-1 1)" : undefined}>
      <path d="M0 0 Q2 -14 6 -26" stroke="#3B0764" strokeWidth={2} fill="none" />
      <g
        transform="translate(6 -26)"
        style={{ animation: "ss-palm 3s ease-in-out infinite", transformBox: "fill-box", transformOrigin: "0 0" }}
      >
        {[-150, -110, -60, -20, 20].map((a, i) => (
          <path
            key={i}
            d="M0 0 Q6 -4 13 1"
            stroke="#3B0764"
            strokeWidth={1.6}
            fill="none"
            strokeLinecap="round"
            transform={`rotate(${a + 90})`}
          />
        ))}
      </g>
    </g>
  );
}

/** Sunset Strip: a striped retro sun (II), a neon grid rolling in (III), palm trees (IV), birds heading home (V). */
export default function SunsetStripScene({ layers }: { layers: number }) {
  return (
    <SceneStage css={CSS}>
      <defs>
        <linearGradient id="ss-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FEF08A" />
          <stop offset="1" stopColor="#EC4899" />
        </linearGradient>
        <mask id="ss-bands">
          <rect x={0} y={0} width={400} height={50} fill="#fff" />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={0} y={24 + i * 5} width={400} height={1 + i * 0.6} fill="#000" />
          ))}
        </mask>
      </defs>
      {layers >= 1 && (
        <g style={{ animation: "ss-glow 3s ease-in-out infinite" }} mask="url(#ss-bands)">
          <circle cx={300} cy={34} r={20} fill="url(#ss-sun)" />
        </g>
      )}
      {layers >= 2 && (
        <g>
          <rect x={-400} y={36} width={1200} height={14} fill="#3B0764" opacity={0.55} />
          <g style={{ animation: "ss-grid .8s linear infinite" }}>
            {[0, 1, 2, 3].map((i) => (
              <line key={i} x1={-400} x2={800} y1={34 + i * 6} y2={34 + i * 6} stroke="#F472B6" strokeWidth={0.5} />
            ))}
          </g>
          {Array.from({ length: 21 }, (_, i) => (
            <line
              key={i}
              x1={200 + (i - 10) * 8}
              y1={36}
              x2={200 + (i - 30) * 40}
              y2={50}
              stroke="#F472B6"
              strokeWidth={0.5}
            />
          ))}
          <line x1={-400} x2={800} y1={36} y2={36} stroke="#F9A8D4" strokeWidth={0.8} />
        </g>
      )}
      {layers >= 3 && (
        <>
          <g transform="translate(238 50)">
            <Palm />
          </g>
          <g transform="translate(372 50)">
            <Palm flip />
          </g>
        </>
      )}
      {layers >= 4 &&
        Array.from({ length: 5 }, (_, i) => (
          <g key={i} transform={`translate(${i * 7} ${9 + (i % 3) * 3 + rand(i, 1) * 2})`}>
            <g style={{ animation: `ss-fly 18s linear ${-i * 0.25}s infinite` }}>
              <path
                d="M-2.5 -1 L0 0.6 L2.5 -1"
                stroke="#3B0764"
                strokeWidth={0.7}
                fill="none"
                style={{
                  transformBox: "fill-box",
                  transformOrigin: "50% 100%",
                  animation: `ss-flap ${0.4 + i * 0.03}s ease-in-out infinite`,
                }}
              />
            </g>
          </g>
        ))}
    </SceneStage>
  );
}
