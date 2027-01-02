"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/AuthContext";
import { useCoins } from "@/hooks/useCoins";
import { useWins } from "@/hooks/useWins";
import { isPoolTierUnlocked, isPoolUnlocked, POOL_CONDITIONS } from "@/domain/progression/poolUnlocks";

interface Props {
  poolId: string;
  name: string;
  /** How the pool unlocks (with its coin cost), for anyone not signed in. */
  how: string;
  free: boolean;
}

const button =
  "inline-flex min-h-12 shrink-0 items-center justify-center rounded-[14px] bg-accent-fill px-5 text-[15px] font-extrabold text-neutral-950 transition hover:bg-accent-fill-bright";

/**
 * The pool page's play box. The page itself is the same for everyone (search engines read it),
 * so this says the general rule until it knows who's looking, then what's true for them:
 * unlocked and ready to draft, won but not yet bought, or still to win.
 */
export default function PoolPlayCallout({ poolId, name, how, free }: Props) {
  const { user } = useAuth();
  const { wins, loading: winsLoading } = useWins();
  const { purchasedPools, unlockedPools, loading: coinsLoading } = useCoins();
  const known = !!user && !winsLoading && !coinsLoading;
  const unlocked = free || (known && isPoolUnlocked(poolId, wins, purchasedPools, unlockedPools));
  const won = known && isPoolTierUnlocked(poolId, wins, unlockedPools);
  const cond = POOL_CONDITIONS.find((c) => c.poolId === poolId);
  const cost = cond?.cost ?? 0;
  const coinsOnly = !!cond && !cond.winsRequired && !cond.checkWin;

  let text: React.ReactNode;
  let action: { href: string; label: string };
  if (unlocked) {
    text = free ? <>Free to play, no sign-up needed.</> : <>You&apos;ve unlocked {name}.</>;
    action = { href: `/draft?category=${poolId}`, label: `Draft ${name}` };
  } else if (won) {
    text = (
      <>
        {!coinsOnly && <span className="font-bold text-ink">You&apos;ve done the winning part. </span>}
        Unlock {name} for {cost} coins on the play page.
      </>
    );
    action = { href: "/play/cpu", label: "Unlock it" };
  } else {
    text = (
      <>
        <span className="font-bold text-ink">{known ? "To unlock:" : "Unlocks as you play:"}</span> {how}.
        {known ? "" : " Modern Day is free from your first game."}
      </>
    );
    action = known
      ? { href: "/play/cpu", label: "Play to unlock it" }
      : { href: "/draft?category=modern-day", label: "Start with Modern Day" };
  }

  return (
    <section className="flex flex-col gap-3 rounded-[18px] border border-accent-line-deep bg-brand-tint p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-ink-soft">{text}</p>
      <Link href={action.href} className={button}>
        {action.label}
      </Link>
    </section>
  );
}
