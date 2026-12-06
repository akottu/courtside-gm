import Icon from "@/components/ui/Icon";
import Link from "next/link";
import { soloVsCpus } from "@/domain/pvp/groupGauntlet";
import { FRIEND_HREF, ONLINE_HREF } from "@/domain/modes/catalog";

const TARGETS = {
  online: { href: ONLINE_HREF, label: "Back to Online" },
  custom: { href: FRIEND_HREF, label: "New game" },
  home: { href: "/", label: "Back to home" },
} as const;

export type BackTarget = keyof typeof TARGETS;

/**
 * Where a game came from: games listed for anyone are Online's, private ones
 * (invite links, challenges, groups) lead to New game with "a friend" picked,
 * and The Cut against CPUs (private, but nobody else in it) goes home.
 */
export const backTargetOf = (
  game: { visibility?: string | null; gauntlet?: unknown } | null | undefined,
): BackTarget =>
  !game
    ? "home"
    : game.visibility === "public"
      ? "online"
      : soloVsCpus(game.gauntlet as Parameters<typeof soloVsCpus>[0])
        ? "home" // The Cut against CPUs starts from its own page
        : "custom";

/** Who New game opens on after a group game: Online's games online, private ones with a friend, CPU-only ones vs the CPU. */
export const NEW_GAME_VS = { online: "online", custom: "friend", home: "cpu" } as const;

/** The link back to Online, New game or home. */
export default function BackButton({ to, className = "" }: { to: BackTarget; className?: string }) {
  const t = TARGETS[to];
  return (
    <Link
      href={t.href}
      className={`text-sm font-semibold text-neutral-500 transition hover:text-brand-400 ${className}`}
    >
      <Icon name="arrow_back" /> {t.label}
    </Link>
  );
}
