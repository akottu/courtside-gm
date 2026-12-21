import type { CSSProperties } from "react";
import type { BannerEffect } from "@/domain/progression/cosmeticTiers";
import Spotlights from "./Spotlights";

/** A number from 0 to 1 for item i's trait k: the same on the server and in the browser. */
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * What a banner's tiers add over its design (BANNER_LADDERS in cosmeticTiers), each kind its own. Solids: a gloss
 * and a glowing edge, LED lights running round the border, rings pulsing out, confetti. Gradients: a light sweep,
 * glitter rising, speed lines and chevrons, lightning. Teams: arena lights along the top, the crowd, camera
 * flashes, spotlights (their stripes slide in HeaderBanner). `accent` is a light color of the banner's own;
 * `colors` its confetti. Everything loops without a seam, and stops for anyone who prefers less motion.
 */
export default function BannerTierFx({
  effects,
  accent,
  colors,
}: {
  effects: Set<BannerEffect>;
  accent: string;
  colors: string[];
}) {
  const on = (e: BannerEffect) => effects.has(e);
  // A size container, so confetti falls the banner's own height (cqh) however tall it is.
  const a = { ["--banner-accent" as string]: accent, containerType: "size" } as CSSProperties;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl" style={a} aria-hidden>
      {on("gloss") && (
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(100deg,transparent 30%,rgba(255,255,255,.18) 42%,rgba(255,255,255,.05) 50%,transparent 60%)",
          }}
        />
      )}
      {on("edge") && <div className="banner-edge absolute inset-0 rounded-2xl" />}
      {on("led") && (
        <svg className="banner-motion absolute inset-0 h-full w-full overflow-visible">
          <rect
            width="100%"
            height="100%"
            rx={16}
            fill="none"
            stroke={accent}
            strokeWidth={5}
            strokeDasharray="6 10"
            strokeLinecap="round"
            className="banner-led"
            style={{ filter: `drop-shadow(0 0 3px ${accent})` }}
          />
        </svg>
      )}
      {on("rings") &&
        [0, 1].map((k) => (
          <div
            key={k}
            data-k={k}
            className="banner-ring banner-motion absolute rounded-full"
            style={{ border: `2px solid ${accent}`, boxShadow: `0 0 10px ${accent}`, animationDelay: `${-k * 1.2}s` }}
          />
        ))}
      {on("confetti") &&
        Array.from({ length: 46 }, (_, i) => (
          <div
            key={i}
            className="banner-fall banner-motion absolute top-0"
            style={
              {
                left: `${rand(i, 1) * 100}%`,
                width: 4,
                height: 7,
                borderRadius: 1,
                background: colors[i % colors.length],
                "--dx": `${(rand(i, 2) - 0.5) * 30}px`,
                animationDuration: `${1.6 + rand(i, 3) * 1.2}s`,
                animationDelay: `${-rand(i, 4) * 3}s`,
              } as CSSProperties
            }
          />
        ))}
      {on("sweep") && (
        <div className="banner-sweep banner-motion absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      )}
      {on("glitter") &&
        Array.from({ length: 28 }, (_, i) => (
          <div
            key={i}
            className="banner-rise banner-motion absolute bottom-0 rounded-full"
            style={{
              left: `${rand(i, 5) * 100}%`,
              width: 3,
              height: 3,
              background: i % 3 ? accent : "#FFFFFF",
              boxShadow: `0 0 4px ${accent}`,
              animationDuration: `${2 + rand(i, 6) * 2}s`,
              animationDelay: `${-rand(i, 7) * 4}s`,
            }}
          />
        ))}
      {on("streaks") && (
        <>
          {Array.from({ length: 9 }, (_, i) => (
            <div
              key={i}
              className="banner-streak banner-motion absolute h-[2px] w-24 rounded-full"
              style={{
                top: `${10 + rand(i, 17) * 80}%`,
                background: `linear-gradient(90deg,transparent,${i % 2 ? "#FFFFFF" : accent})`,
                animationDuration: `${0.9 + rand(i, 18) * 0.8}s`,
                animationDelay: `${-rand(i, 19) * 2}s`,
              }}
            />
          ))}
          {[0, 1, 2, 3].map((k) => (
            <svg
              key={k}
              className="banner-chevron banner-motion absolute inset-y-0 h-full w-10"
              viewBox="0 0 10 20"
              preserveAspectRatio="none"
              style={{ animationDelay: `${-k * 0.6}s` }}
            >
              <polyline
                points="2,2 8,10 2,18"
                fill="none"
                stroke={accent}
                strokeWidth={2.2}
                style={{ filter: `drop-shadow(0 0 2px ${accent})` }}
              />
            </svg>
          ))}
        </>
      )}
      {on("lightning") && (
        <svg className="banner-motion absolute inset-0 h-full w-full" viewBox="0 0 400 44" preserveAspectRatio="none">
          {[0, 1, 2].map((k) => (
            <polyline
              key={k}
              points={Array.from(
                { length: 14 },
                (_, i) => `${i * 31},${k === 1 ? 40 - rand(i + k * 20, 8) * 8 : 2 + rand(i + k * 20, 8) * 8}`,
              ).join(" ")}
              fill="none"
              stroke={k === 2 ? "#FFFFFF" : accent}
              strokeWidth={1.6}
              className="banner-crackle"
              style={{
                filter: `drop-shadow(0 0 3px ${accent})`,
                animationDuration: `${1.1 + k * 0.37}s`,
                animationDelay: `${-k * 0.4}s`,
              }}
            />
          ))}
        </svg>
      )}
      {on("arena") &&
        Array.from({ length: 14 }, (_, i) => (
          <div
            key={i}
            className="banner-light banner-motion absolute rounded-full"
            style={{
              top: 3,
              left: `${4 + i * 7}%`,
              width: 6,
              height: 6,
              background: "#FFF8E1",
              boxShadow: `0 0 8px 3px ${accent}`,
              animationDuration: `${1.4 + rand(i, 9)}s`,
              animationDelay: `${-rand(i, 10) * 2}s`,
            }}
          />
        ))}
      {on("crowd") && (
        <svg className="absolute inset-x-0 bottom-0 h-[45%] w-full" viewBox="0 0 400 20" preserveAspectRatio="none">
          {Array.from({ length: 34 }, (_, i) => (
            <g
              key={i}
              className="banner-bob banner-motion"
              style={{ animationDuration: `${0.5 + rand(i, 11) * 0.5}s`, animationDelay: `${-rand(i, 12)}s` }}
            >
              <circle cx={i * 12 + 4} cy={9} r={3.2} fill="#0A0A0A" opacity={0.75} />
              <rect x={i * 12} y={12} width={8} height={10} rx={3} fill="#0A0A0A" opacity={0.75} />
            </g>
          ))}
        </svg>
      )}
      {on("flashes") &&
        Array.from({ length: 10 }, (_, i) => (
          <div
            key={i}
            // Held still, every third flash is caught going off (globals.css, "Effects").
            data-lit={i % 3 === 0 ? "" : undefined}
            className="banner-flash banner-motion absolute"
            style={{
              left: `${rand(i, 13) * 95}%`,
              top: `${20 + rand(i, 14) * 60}%`,
              width: 14,
              height: 14,
              background: "radial-gradient(circle,#fff 0,#fff 20%,transparent 70%)",
              animationDuration: `${0.9 + rand(i, 15) * 1.2}s`,
              animationDelay: `${-rand(i, 16) * 2}s`,
            }}
          />
        ))}
      {on("spotlight") && <Spotlights />}
    </div>
  );
}
