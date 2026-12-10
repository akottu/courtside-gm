import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { displayName, HttpError } from "./apiServer";
import { groupModeOf, loadGroup, writeGroup, type GroupMode, type GroupRow } from "./groupServer";
import { notify } from "./notify";
import { isUuid } from "@/domain/ids";
import { poolName } from "@/domain/players/pools";
import { addInvites, declineInvite, invitesOf, MAX_INVITES } from "@/domain/pvp/groupInvites";

/** How many times an invite list write is retried when someone else wrote first. */
const RETRIES = 4;

const MODE_NAMES: Record<GroupMode, string> = {
  "playoff-run": "Playoff Run",
  gauntlet: "The Cut",
  "sealed-list": "Sealed List",
  "read-the-room": "Read the Room",
  "tag-team": "Tag Team",
};

/** The group's name in a notification: "Tag Team". */
export const groupModeName = (match: Pick<GroupRow, "mode">): string => MODE_NAMES[groupModeOf(match)];

/**
 * `byId` (the host, or a GM in the lobby) invites `ids` to a waiting group:
 * each new invitee is put on the game's list and notified to accept or
 * decline. Ids that aren't players, are seated or already waiting are
 * skipped. Returns who was newly invited.
 */
export async function inviteToGroup(
  db: SupabaseClient,
  matchId: string,
  byId: string,
  ids: unknown,
): Promise<{ invited: string[] }> {
  if (!Array.isArray(ids) || ids.length === 0) return { invited: [] };
  const wanted = Array.from(new Set(ids.filter((x): x is string => typeof x === "string" && isUuid(x)))).slice(
    0,
    MAX_INVITES,
  );
  if (wanted.length === 0) throw new HttpError(400, "Pick who to invite.");
  const { data: profiles, error } = await db.from("profiles").select("id, display_name").in("id", wanted);
  if (error) throw new HttpError(500, error.message);
  // In the order they were picked (the lookup returns them in its own order).
  const people = (profiles ?? [])
    .map((p) => ({
      id: p.id as string,
      name: ((p.display_name as string | null) ?? "").slice(0, 40) || "A GM",
    }))
    .sort((a, b) => wanted.indexOf(a.id) - wanted.indexOf(b.id));
  if (people.length === 0) throw new HttpError(404, "Player not found.");

  for (let i = 0; i < RETRIES; i++) {
    const { match, members } = await loadGroup(db, matchId);
    if (match.status !== "waiting") throw new HttpError(400, "This game has already started.");
    if (match.host_id !== byId && !members.some((m) => m.user_id === byId))
      throw new HttpError(403, "You're not in this game.");
    const { invited, added } = addInvites(invitesOf(match.invited), people, {
      by: byId,
      seated: members.map((m) => m.user_id),
    });
    if (added.length === 0) return { invited: [] };
    if (!(await writeGroup(db, match, { invited }))) continue;
    const by = await displayName(db, byId);
    for (const p of added) {
      notify(
        p.id,
        "group_invite",
        `${by} invited you to ${groupModeName(match)}`,
        `${poolName(match.category)} · accept or decline in the lobby`,
        `/group/${match.id}`,
      );
    }
    return { invited: added.map((p) => p.id) };
  }
  throw new HttpError(409, "The game changed. Try again.");
}

/** `userId` turns down their invite to a waiting group; the host hears about it. */
export async function declineGroupInvite(db: SupabaseClient, matchId: string, userId: string): Promise<{ ok: true }> {
  for (let i = 0; i < RETRIES; i++) {
    const { match } = await loadGroup(db, matchId);
    const { invited, declined } = declineInvite(invitesOf(match.invited), userId);
    if (!declined) throw new HttpError(403, "There's no invite of yours to decline.");
    if (match.status !== "waiting") return { ok: true };
    if (!(await writeGroup(db, match, { invited }))) continue;
    const name = await displayName(db, userId);
    notify(
      match.host_id,
      "group_invite",
      `${name} declined your invite`,
      `${groupModeName(match)} · ${poolName(match.category)}`,
      `/group/${match.id}`,
    );
    return { ok: true };
  }
  throw new HttpError(409, "The game changed. Try again.");
}
