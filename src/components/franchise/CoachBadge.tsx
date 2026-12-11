import Icon from "@/components/ui/Icon";
import { jerseyColors } from "@/domain/players/jerseyColors";

/**
 * A head coach's badge, drawn in the same frame as a player's jersey
 * (PlayerSilhouette): the same size circle, with a whistle in his team's
 * colors inside it, so it lines up with the jerseys around it.
 */
export default function CoachBadge({ team, className = "h-8 w-8" }: { team: string; className?: string }) {
  const { body, trim } = jerseyColors([team]);
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-background ${className}`}
      aria-hidden
    >
      <span
        className="flex h-[78%] w-[78%] items-center justify-center rounded-full border-2"
        style={{ background: body, borderColor: trim, color: trim }}
      >
        <Icon name="sports" />
      </span>
    </span>
  );
}
