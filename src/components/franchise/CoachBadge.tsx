import { SUIT, suitColors } from "@/domain/players/jerseyColors";

// A suit jacket in the jersey's frame (PlayerSilhouette's viewBox): shoulders, the shirt's V, tie and lapels.
const JACKET = "M38 12 L62 12 L78 20 Q83 23 83 31 L83 88 Q50 93 17 88 L17 31 Q17 23 22 20 Z";
const SHIRT = "M38 12 L62 12 L50 46 Z";
const TIE = "M47.5 15 L52.5 15 L51.6 20 L54.5 40 L50 46 L45.5 40 L48.4 20 Z";
const LAPELS = "M38 12 L31 17 L35 28 L31 31 L48.5 55 L50 46 Z M62 12 L69 17 L65 28 L69 31 L51.5 55 L50 46 Z";
const LAPEL = "#161A22";
const SEAM = "#0D1016";
const BUTTON = "#9CA3AF";

/**
 * A head coach, drawn the size of a player's jersey (PlayerSilhouette) so he lines up with his players: a charcoal
 * suit with his team's color on the tie and the edge, and a pocket square in its trim (suitColors).
 */
export default function CoachBadge({ team, className = "h-8 w-8" }: { team: string; className?: string }) {
  const { tie, pocket } = suitColors(team);
  return (
    <span className={`relative block shrink-0 ${className}`} aria-hidden>
      <svg viewBox="8 6 84 92" overflow="visible" className="h-full w-full">
        <path d={JACKET} fill={SUIT} />
        <path d={SHIRT} fill="#F4F4F5" />
        <path d={TIE} fill={tie} stroke="#111111" strokeWidth="0.8" />
        <path d={LAPELS} fill={LAPEL} />
        <path d="M50 55 L50 89" stroke={SEAM} strokeWidth="1.4" opacity="0.7" />
        <path d="M27 40 L27 86 M73 40 L73 86" stroke={SEAM} strokeWidth="1.6" opacity="0.5" />
        <path d="M63 44 L67 39 L69 43 L71 39 L73 44 Z" fill={pocket} />
        <circle cx="50" cy="63" r="1.8" fill={BUTTON} />
        <circle cx="50" cy="73" r="1.8" fill={BUTTON} />
        <path d={JACKET} fill="none" stroke={tie} strokeWidth="3" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
