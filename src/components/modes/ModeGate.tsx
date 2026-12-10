"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import CenteredMessage from "@/components/ui/CenteredMessage";
import { useModeStatuses } from "@/hooks/useModeStatuses";
import { openModeWeek } from "@/domain/progression/modeOfTheWeek";
import { MODE_UNLOCK_GAMES, playsWord, poolOpensMode } from "@/domain/progression/modeUnlocks";
import ModeUnlockActions from "./ModeUnlockActions";

/**
 * Wraps a mode's page: a signed-in player who hasn't opened the mode sees how
 * to (src/domain/progression/modeUnlocks) instead of the game. Signed-out
 * visitors can try any mode. A pool that is always played in this mode
 * (`poolOpensMode`, as ?category=) opens it regardless, and so does this
 * week's Mode of the Week (?week=), which is free to everyone.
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
  const { modes, loading, buy } = useModeStatuses();
  if (poolOpensMode(mode, category)) return <>{children}</>;
  if (openModeWeek(mode, params.get("week"), new Date())) return <>{children}</>;
  if (loading) return <CenteredMessage busy fullScreen={fullScreen} title="Loading…" />;
  const status = modes?.find((m) => m.id === mode);
  if (!status || status.unlocked) return <>{children}</>;
  return (
    <CenteredMessage
      eyebrow="Locked mode"
      title={status.name}
      fullScreen={fullScreen}
      action={<ModeUnlockActions status={status} buy={buy} />}
    >
      {status.forSale
        ? `${status.name} is on sale to you: unlock it with coins.`
        : `Every mode opens from the one before it: play ${MODE_UNLOCK_GAMES} ${status.afterName} ${playsWord(status.after, MODE_UNLOCK_GAMES)} to put ${status.name} on sale, then unlock it with coins.`}
    </CenteredMessage>
  );
}
