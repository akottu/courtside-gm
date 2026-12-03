"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import CenteredMessage from "@/components/ui/CenteredMessage";
import { useModeStatuses } from "@/hooks/useModeStatuses";
import ModeUnlockActions from "./ModeUnlockActions";

/**
 * Wraps a mode's page: a signed-in player who hasn't opened the mode sees how
 * to (src/domain/progression/modeUnlocks) instead of the game. Signed-out
 * visitors can try any mode. A pool that is always played in this mode
 * (`openForPools`, as ?category=) opens it regardless.
 */
export default function ModeGate(props: {
  mode: string;
  fullScreen?: boolean;
  openForPools?: string[];
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<CenteredMessage busy fullScreen={props.fullScreen ?? true} title="Loading…" />}>
      <ModeGateInner {...props} />
    </Suspense>
  );
}

function ModeGateInner({
  mode,
  fullScreen = true,
  openForPools,
  children,
}: {
  mode: string;
  fullScreen?: boolean;
  openForPools?: string[];
  children: React.ReactNode;
}) {
  const category = useSearchParams().get("category");
  const { modes, loading, buy } = useModeStatuses();
  if (category && openForPools?.includes(category)) return <>{children}</>;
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
      Every mode opens from the one before it. Play {status.afterName} to unlock {status.name}, or unlock it now with
      coins.
    </CenteredMessage>
  );
}
