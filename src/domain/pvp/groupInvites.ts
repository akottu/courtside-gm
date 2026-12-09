/**
 * Invites to a group game (Tag Team, Read the Room, Sealed List, The Cut):
 * who the host (or a GM in the lobby) asked to play, kept on the game
 * (`group_matches.invited`) so the lobby can say who it's waiting on. An
 * invitee accepts by taking a seat (they leave the list) or declines (they
 * stay on it, marked declined, until invited again).
 */
import { GROUP_MAX } from "./groupDraft";

export interface GroupInvite {
  id: string;
  name: string;
  /** Turned it down. */
  declined?: true;
}

/** The most people one game can have invited: everyone else at the biggest table. */
export const MAX_INVITES = GROUP_MAX - 1;

/** The stored list, whatever the column holds (an old row has none). */
export function invitesOf(raw: unknown): GroupInvite[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const { id, name, declined } = x as Record<string, unknown>;
    if (typeof id !== "string" || !id) return [];
    return [{ id, name: typeof name === "string" && name ? name : "A GM", ...(declined === true ? { declined } : {}) }];
  });
}

/** Invites still waiting for an answer. */
export const waitingInvites = (invited: readonly GroupInvite[]): GroupInvite[] => invited.filter((i) => !i.declined);

/**
 * `people` invited: anyone not already seated or waiting is added (someone who
 * declined is asked again); the caller and the seated are skipped. Returns the
 * new list and who was newly asked (to notify). Never more than MAX_INVITES
 * waiting at once.
 */
export function addInvites(
  invited: readonly GroupInvite[],
  people: readonly { id: string; name: string }[],
  { by, seated }: { by: string; seated: readonly string[] },
): { invited: GroupInvite[]; added: GroupInvite[] } {
  const next = invited.map((i) => ({ ...i }));
  const added: GroupInvite[] = [];
  for (const p of people) {
    if (!p.id || p.id === by || seated.includes(p.id)) continue;
    const existing = next.find((i) => i.id === p.id);
    if (existing && !existing.declined) continue;
    if (waitingInvites(next).length >= MAX_INVITES) break;
    const invite: GroupInvite = { id: p.id, name: p.name };
    if (existing) next[next.indexOf(existing)] = invite;
    else next.push(invite);
    added.push(invite);
  }
  return { invited: next, added };
}

/** `userId` took a seat: off the list. */
export const acceptInvite = (invited: readonly GroupInvite[], userId: string): GroupInvite[] =>
  invited.filter((i) => i.id !== userId);

/** `userId` turned it down; `declined` is false when they weren't waiting on one. */
export function declineInvite(
  invited: readonly GroupInvite[],
  userId: string,
): { invited: GroupInvite[]; declined: boolean } {
  const mine = invited.find((i) => i.id === userId && !i.declined);
  if (!mine) return { invited: [...invited], declined: false };
  return { invited: invited.map((i) => (i.id === userId ? { ...i, declined: true as const } : i)), declined: true };
}
