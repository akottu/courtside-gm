import Icon from "@/components/ui/Icon";
import Link from "next/link";
import { soloVsCpus } from "@/domain/pvp/groupGauntlet";
import { ONLINE_HREF } from "@/domain/modes/catalog";

const TARGETS = {
  online: { href: ONLINE_HREF, label: "Back to Online" },
  custom: { href: "/play/friends", label: "Back to Custom Game" },
  home: { href: "/", label: "Back to home" },
} as const;

export type BackTarget = keyof typeof TARGETS;

/**
 * Where a game came from: games listed for anyone are Online's, private ones
 * (invite links, challenges, groups) are Custom Game's, and The Cut against
 * CPUs (private, but nobody else in it) goes home. The two flows stay
 * separate, so each game leads back to its own.
 */
export const backTargetOf = (
  game: { visibility?: string | null; gauntlet?: unknown } | null | undefined,
): BackTarget =>
  !game
    ? "home"
    : game.visibility === "public"
      ? "online"
      : soloVsCpus(game.gauntlet as Parameters<typeof soloVsCpus>[0])
        ? "home" // The Cut against CPUs starts from its own page, not Custom Game
        : "custom";

/** The link back to Online, Custom Game or home. */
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
