"use client";

import CenteredMessage from "@/components/ui/CenteredMessage";
import { useModeStatuses } from "@/hooks/useModeStatuses";
import ModeUnlockActions from "./ModeUnlockActions";

/**
 * Wraps a mode's page: a signed-in player who hasn't opened the mode sees how
 * to (src/domain/progression/modeUnlocks) instead of the game. Signed-out
 * visitors can try any mode.
 */
export default function ModeGate({
  mode,
  fullScreen = true,
  children,
}: {
  mode: string;
  fullScreen?: boolean;
  children: React.ReactNode;
}) {
  const { modes, loading, buy } = useModeStatuses();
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
