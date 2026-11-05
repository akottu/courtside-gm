import PlayerSilhouette from "@/components/PlayerSilhouette";
import { jerseyAvatarPlayer, NO_AVATAR } from "@/lib/jerseyAvatar";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GM";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

interface AvatarProps {
  name: string | null;
  url?: string | null;
  size?: number;
  className?: string;
}

/**
 * Profile picture: a legend's jersey ("jersey:<id>"), a photo URL, or initials. Uses a plain <img> rather than
 * next/image because avatar URLs come from whichever OAuth provider the user
 * signed in with, and so can't be pinned to a known remote pattern.
 */
export default function Avatar({ name, url, size = 32, className = "" }: AvatarProps) {
  const label = name ?? "GM";
  const dimension = { width: size, height: size };

  const legend = jerseyAvatarPlayer(url);
  if (legend) {
    return (
      <span style={dimension} className={`inline-block shrink-0 ${className}`} title={`${label} · ${legend.name} #${legend.number}`}>
        <PlayerSilhouette teams={legend.teams} number={legend.number} name={legend.name} className="h-full w-full" />
      </span>
    );
  }

  if (url && url !== NO_AVATAR) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={label}
        referrerPolicy="no-referrer"
        style={dimension}
        className={`shrink-0 rounded-full border border-neutral-700 object-cover ${className}`}
      />
    );
  }

  return (
    <span
      style={{ ...dimension, fontSize: Math.max(10, Math.round(size * 0.38)) }}
      className={`flex shrink-0 items-center justify-center rounded-full border border-neutral-700 bg-neutral-800 font-bold text-neutral-300 ${className}`}
      aria-hidden="true"
    >
      {initials(label)}
    </span>
  );
}
