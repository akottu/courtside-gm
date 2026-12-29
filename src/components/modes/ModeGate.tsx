"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import CenteredMessage from "@/components/ui/CenteredMessage";
import ShopLink from "@/components/shop/ShopLink";
import { useAuth } from "@/hooks/AuthContext";
import { useModeStatuses } from "@/hooks/useModeStatuses";
import { OwnedPoolsProvider } from "@/hooks/OwnedPools";
import { usePoolShop } from "@/hooks/usePoolShop";
import { defaultOpponentFor, MODE_CATALOG, newGameHref } from "@/domain/modes/catalog";
import { isValidPoolId } from "@/domain/players/pools";
import { openModeWeek } from "@/domain/progression/modeOfTheWeek";
import { MODE_UNLOCK_GAMES, playsWord, poolOpensMode } from "@/domain/progression/modeUnlocks";
import LockedPool from "./LockedPool";
import ModeUnlockActions from "./ModeUnlockActions";

/**
 * Wraps a mode's page: a signed-in player who hasn't opened the mode sees how
 * to (src/domain/progression/modeUnlocks) instead of the game, and one sent
 * here in a pool they don't own (?category=) sees how to get it. Games are
 * started only in owned pools: a random one is drawn from them (useOwnedPools).
 * Signed-out visitors can try any mode and pool. A pool that is always played
 * in this mode (`poolOpensMode`, as ?category=) opens it regardless, and so
 * does this week's Mode of the Week (?week=), which is free to everyone.
 */
export default function ModeGate(props: { mode: string; fullScreen?: boolean; children: React.ReactNode }) {
  return (
    <Suspense fallback={<CenteredMessage busy fullScreen={props.fullScreen ?? true} title="Loading…" />}>
      <ModeGateInner {...props} />
    </Suspense>
  );
}

function ModeGateInner({
  mode,
  fullScreen = true,
  children,
}: {
  mode: string;
  fullScreen?: boolean;
  children: React.ReactNode;
}) {
  const params = useSearchParams();
  const category = params.get("category");
  const { user, loading: authLoading } = useAuth();
  const { modes, loading, buy } = useModeStatuses();
  const pools = usePoolShop();
  if (poolOpensMode(mode, category)) return <>{children}</>;
  if (openModeWeek(mode, params.get("week"), new Date())) return <>{children}</>;
  if (loading || authLoading || (user && pools.loading)) {
    return <CenteredMessage busy fullScreen={fullScreen} title="Loading…" />;
  }
  const info = MODE_CATALOG.find((m) => m.id === mode);
  const backHref = newGameHref(defaultOpponentFor(info), info?.id);
  const status = modes?.find((m) => m.id === mode);
  if (!status || status.unlocked) {
    if (!user) return <>{children}</>;
    if (category && isValidPoolId(category) && !pools.canPlay(category)) {
      return (
        <LockedPool
          poolId={category}
          eyebrow={info?.name ?? status?.name ?? "Locked pool"}
          backHref={backHref}
          pools={pools}
          fullScreen={fullScreen}
        />
      );
    }
    return <OwnedPoolsProvider value={pools.canPlay}>{children}</OwnedPoolsProvider>;
  }
  return (
    <CenteredMessage
      eyebrow="Locked mode"
      title={status.name}
      fullScreen={fullScreen}
      action={
        <div className="flex w-full flex-col items-center gap-4">
          <ModeUnlockActions status={status} buy={buy} />
          <Link
            href={backHref}
            className="font-button inline-flex min-h-11 items-center rounded-xl border border-neutral-700 px-4 font-semibold text-neutral-200 hover:border-neutral-500"
          >
            Back to New game
          </Link>
          <div className="w-full">
            <ShopLink tab="modes" label="See every mode and its price in the Shop" />
          </div>
        </div>
      }
    >
      {status.forSale
        ? `${status.name} is on sale to you: unlock it with coins.`
        : `Every mode opens from the one before it: play ${MODE_UNLOCK_GAMES} ${status.afterName} ${playsWord(status.after, MODE_UNLOCK_GAMES)} to put ${status.name} on sale, then unlock it with coins.`}
    </CenteredMessage>
  );
}
