import Eyebrow from "@/components/kit/Eyebrow";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { tierText } from "@/components/ui/tierStyle";
import { playerLine, jerseyNumber, type Player } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";

interface Props {
  player: Player;
  /** Show the rating, or a "?" until the guess is in. */
  revealed: boolean;
  /** After a guess: green for right, red for wrong. */
  verdict?: "right" | "wrong" | null;
  label: string;
}

/** One side of Higher or Lower: who he is, and his rating once it's known. */
export default function HlPlayerCard({ player, revealed, verdict = null, label }: Props) {
  const rating = tierText(player.rating, true);
  const ring =
    verdict === "right"
      ? "border-success-line-bright"
      : verdict === "wrong"
        ? "border-danger-line-bright"
        : "border-line";
  return (
    <div
      className={`flex min-w-0 flex-1 flex-row items-center gap-3 rounded-3xl border-2 bg-surface px-4 py-4 text-left transition sm:flex-col sm:py-6 sm:text-center ${ring}`}
    >
      <PlayerSilhouette
        teams={player.teams}
        season={kitSeason(player)}
        number={jerseyNumber(player)}
        name={player.name}
        className="h-14 w-14 sm:order-2 sm:h-24 sm:w-24"
      />
      <div className="min-w-0 flex-1 sm:order-3 sm:flex-none">
        <Eyebrow size="sm" className="text-ink-faint sm:hidden">
          {label}
        </Eyebrow>
        <p className="text-lg font-player font-extrabold text-ink sm:text-2xl" style={{ textWrap: "balance" }}>
          {player.name}
        </p>
        <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">{playerLine(player)}</p>
      </div>
      <Eyebrow size="sm" className="order-1 hidden text-ink-faint sm:block">
        {label}
      </Eyebrow>
      <p
        className={`shrink-0 font-rating text-[64px] font-black leading-[0.8] tracking-tight sm:order-4 sm:text-7xl ${revealed ? rating.className : "text-ink-dim"}`}
        style={revealed ? rating.style : undefined}
        aria-live="polite"
      >
        {revealed ? player.rating : "?"}
      </p>
    </div>
  );
}
