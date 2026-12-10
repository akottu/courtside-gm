"use client";

import PoolPlayersSheet from "@/components/draft/PoolPlayersSheet";
import { usePoolData } from "@/hooks/usePoolData";

/**
 * A pool's player list, opened from a page that doesn't load the players up
 * front (the Shop): the players load on the first look, then the sheet opens.
 */
export default function PoolPlayersPeek({
  poolId,
  locked,
  onClose,
}: {
  poolId: string;
  locked: boolean;
  onClose: () => void;
}) {
  const { ready, failed } = usePoolData();
  if (failed) return null;
  return ready ? <PoolPlayersSheet poolId={poolId} locked={locked} onClose={onClose} /> : null;
}
