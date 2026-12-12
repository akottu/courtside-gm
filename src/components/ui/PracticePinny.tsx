import { JERSEY_PATH } from "@/domain/players/jerseyColors";
import type { Kit } from "@/domain/progression/practiceKits";

const MESH = (() => {
  const dots: string[] = [];
  for (let x = 22; x < 80; x += 5)
    for (let y = 16; y < 92; y += 5) dots.push(`M${x - 0.9} ${y}a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0-1.8 0`);
  return dots.join("");
})();

/**
 * A practice kit's pinny (src/domain/progression/practiceKits): a plain mesh
 * jersey in the kit's color with white trim and no number, in the same frame
 * as a player's jersey (PlayerSilhouette).
 */
export default function PracticePinny({ kit, className = "" }: { kit: Kit; className?: string }) {
  const clip = `pinny-${kit.id}`;
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-full border border-white/10 bg-background ${className}`}>
      <svg viewBox="0 0 100 100" className="h-full w-full" role="img" aria-label={`${kit.label} practice jersey`}>
        <defs>
          <clipPath id={clip}>
            <path d={JERSEY_PATH} />
          </clipPath>
        </defs>
        <g transform="translate(50 52) scale(0.82) translate(-50 -50)">
          <path d={JERSEY_PATH} fill={kit.base} />
          <path d={MESH} fill="#FFFFFF" opacity={0.18} clipPath={`url(#${clip})`} />
          <path
            d={JERSEY_PATH}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.55}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}
