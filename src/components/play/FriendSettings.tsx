"use client";

import { GAUNTLET_ROUND_HOURS_OPTIONS } from "@/domain/pvp/groupGauntlet";
import type { useFriendGame } from "@/hooks/useFriendGame";
import InviteField from "./InviteField";
import { Chips, Choice } from "./SetupControls";

/**
 * New game's settings for a game with friends (the mode, pool and rating are
 * shown around it): who you're inviting, and the few choices some modes have,
 * namely a group's size, The Cut's time a round and a head-to-head's bidding.
 */
export default function FriendSettings({ setup, meId }: { setup: ReturnType<typeof useFriendGame>; meId: string }) {
  return (
    <div className="flex flex-col gap-3.5">
      <InviteField
        invitees={setup.invitees}
        max={setup.maxInvites}
        meId={meId}
        onInvite={setup.invite}
        onRemove={setup.uninvite}
      />
      {setup.group && (
        <Chips
          label={setup.tag ? "How many GMs · split into two teams in the lobby" : "How many GMs"}
          value={setup.size}
          options={setup.sizes}
          onChange={setup.setSize}
        />
      )}
      {setup.gauntlet && (
        <Chips
          label="Time to play each round"
          value={setup.hours}
          options={[...GAUNTLET_ROUND_HOURS_OPTIONS]}
          render={(h) => (h === 24 ? "1 day" : h === 1 ? "1 hour" : `${h} hours`)}
          onChange={setup.setHours}
        />
      )}
      {setup.canSeal && (
        <Choice
          label="Bidding"
          value={setup.bidding}
          onChange={setup.setBidding}
          options={[
            ["rounds", "Round by round", "One player at a time"],
            ["sealed", "Sealed list", "Rank them all up front"],
          ]}
        />
      )}
    </div>
  );
}
