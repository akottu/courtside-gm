"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ProfileMatch } from "@/data/profiles";
import { friendModeChoice, type ModeInfo } from "@/domain/modes/catalog";
import { gameMode, isGameMode } from "@/domain/modes/modes";
import { pickRandomPool } from "@/domain/players/randomPool";
import { GROUP_MAX, GROUP_MIN, ROOM_MIN } from "@/domain/pvp/groupDraft";
import { DEFAULT_GAUNTLET_ROUND_HOURS, isGauntletRoundHours } from "@/domain/pvp/groupGauntlet";
import { TAG_TEAM_COUNT } from "@/domain/pvp/tagTeam";
import { ROSTER_SIZE } from "@/domain/types";
import { groupAction } from "./groupClient";
import { matchAction } from "./matchClient";
import { useProfileSummary } from "./usePublicProfile";

/** Someone you're inviting. */
export type Invitee = ProfileMatch;
export type Bidding = "rounds" | "sealed";

/** Tag Team's usual table: two teams of two. */
const TAG_DEFAULT_SIZE = 4;

/**
 * Setting up a game with friends from New game's "A friend": who you're
 * inviting (one for a head-to-head, up to a full table for a group game; a
 * profile's Challenge button, ?challenge=<id>, puts that GM in), the group's
 * size, The Cut's hours a round and the bidding style, and `create`, which
 * makes the game, sends the invites and says where to go. Nobody invited:
 * a private game with a link to send.
 */
export function useFriendGame(mode: ModeInfo) {
  const params = useSearchParams();
  const [invitees, setInvitees] = useState<Invitee[]>([]);
  // Null until picked: the size follows the invites.
  const [chosenSize, setChosenSize] = useState<number | null>(null);
  const [hours, setHours] = useState<number>(DEFAULT_GAUNTLET_ROUND_HOURS);
  const [bidding, setBidding] = useState<Bidding>("rounds");

  // From a GM's Challenge button: they're the first invite.
  const challenged = useProfileSummary(params.get("challenge"));
  useEffect(() => {
    if (!challenged) return;
    setInvitees((list) =>
      list.some((p) => p.id === challenged.id)
        ? list
        : [
            {
              id: challenged.id,
              display_name: challenged.display_name,
              avatar_url: challenged.avatar_url,
              username: challenged.username,
            },
            ...list,
          ],
    );
  }, [challenged]);

  const group = mode.kind === "Group";
  const choice = friendModeChoice(mode.id);
  const gauntlet = choice === "gauntlet";
  const tag = choice === "tag-team";
  const minSize = choice === "read-the-room" ? ROOM_MIN : GROUP_MIN;
  // A head-to-head has one opponent; a group, everyone else at the table.
  const maxInvites = group ? GROUP_MAX - 1 : 1;
  const shown = invitees.slice(0, maxInvites);
  const size = group
    ? Math.min(
        GROUP_MAX,
        Math.max(minSize, shown.length + 1, chosenSize ?? (tag ? TAG_DEFAULT_SIZE : shown.length + 1)),
      )
    : 2;
  const sizes = Array.from({ length: GROUP_MAX - 1 }, (_, i) => i + 2).filter(
    (n) => n >= Math.max(minSize, shown.length + 1),
  );
  const def = !group && isGameMode(mode.id) ? gameMode(mode.id) : null;
  const canSeal = !!def?.sealed;
  // The pool a group needs: five a GM (Tag Team: five for each team), any for The Cut's rounds.
  const poolPlayers = tag ? TAG_TEAM_COUNT * ROSTER_SIZE : size * ROSTER_SIZE;

  function invite(p: Invitee) {
    setInvitees((list) =>
      list.some((x) => x.id === p.id) ? list : [...list.slice(0, maxInvites), p].slice(0, maxInvites),
    );
  }
  const uninvite = (id: string) => setInvitees((list) => list.filter((p) => p.id !== id));

  /** Makes the game and sends the invites: where to go next, or what went wrong. */
  async function create(
    category: string,
    canPlay: (poolId: string) => boolean,
  ): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
    const pool = category === "random" ? null : category;
    const ids = shown.map((p) => p.id);
    if (group) {
      const res = await groupAction({
        op: "create",
        mode: choice as "gauntlet" | "tag-team" | "read-the-room" | "sealed-list",
        hours: gauntlet && isGauntletRoundHours(hours) ? hours : undefined,
        // The Cut with no pool picked: a new random pool every round.
        category: gauntlet ? pool : (pool ?? pickRandomPool(poolPlayers, canPlay)),
        size,
        visibility: "private",
        format: choice === "sealed-list" ? "sealed" : "rounds",
        hostPlays: false,
        inviteeIds: ids,
      });
      return res.ok ? { ok: true, path: `/group/${res.data.id as string}` } : res;
    }
    const res = await matchAction({
      op: "create",
      mode: mode.id,
      category: pool,
      format: canSeal ? bidding : "rounds",
      visibility: "private",
      inviteeId: ids[0],
    });
    return res.ok ? { ok: true, path: `/match/${res.data.id as string}` } : res;
  }

  return {
    invitees: shown,
    invite,
    uninvite,
    maxInvites,
    group,
    gauntlet,
    tag,
    size,
    sizes,
    setSize: setChosenSize,
    hours,
    setHours,
    canSeal,
    bidding,
    setBidding,
    poolPlayers,
    create,
  };
}
