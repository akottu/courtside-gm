"use client";

import Icon from "@/components/ui/Icon";
import type { GroupActionBody, GroupMemberRow } from "@/hooks/groupClient";
import { TAG_TEAM_BUDGET, teamShares } from "@/domain/pvp/tagTeam";

/**
 * Tag Team's lobby: the two teams side by side, with what each GM's share of
 * the team's money will be. You can move yourself to the other team; the host
 * can move a CPU seat and add a CPU to either team.
 */
export default function TagTeamLobby({
  matchId,
  members,
  size,
  userId,
  host,
  busy,
  act,
}: {
  matchId: string;
  members: GroupMemberRow[];
  size: number;
  userId: string | null;
  /** The host of a private lobby: can add and move CPU seats. */
  host: boolean;
  busy: boolean;
  act: (body: GroupActionBody) => void;
}) {
  const full = members.length >= size;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {[0, 1].map((team) => {
        const on = members.filter((m) => (m.team ?? 0) === team);
        const share = teamShares(on.length)[0];
        return (
          <section key={team} className="flex flex-col gap-1.5 rounded-2xl border border-neutral-800 bg-surface p-3">
            <h2 className="flex items-baseline justify-between text-sm font-extrabold text-white">
              Team {team + 1}
              <span className="font-money text-2xs font-semibold text-neutral-400">
                ${TAG_TEAM_BUDGET}
                {on.length > 0 ? ` · $${share}${on.length > 1 ? " each" : ""}` : ""}
              </span>
            </h2>
            {on.length === 0 && <p className="text-xs text-neutral-500">Nobody yet: a team needs at least one GM.</p>}
            <ul className="flex flex-col gap-1">
              {on.map((m) => {
                const me = m.user_id === userId;
                const movable = me || (host && m.cpu);
                return (
                  <li
                    key={m.user_id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-neutral-800 bg-neutral-900/50 px-3 py-2 text-sm text-white"
                  >
                    <span className="min-w-0 truncate font-semibold">
                      {m.name}
                      {me && <span className="ml-1 text-2xs font-bold text-lime-300">YOU</span>}
                    </span>
                    {movable && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => act({ op: "team", id: matchId, team: 1 - team, userId: m.user_id })}
                        className="shrink-0 text-2xs font-semibold text-neutral-400 hover:text-white disabled:opacity-50"
                      >
                        <Icon name="sync_alt" /> Team {2 - team}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {host && !full && (
              <button
                type="button"
                disabled={busy}
                onClick={() => act({ op: "add_cpu", id: matchId, team })}
                className="rounded-lg border border-dashed border-neutral-700 px-3 py-2 text-xs font-semibold text-neutral-400 hover:border-neutral-500 hover:text-white disabled:opacity-50"
              >
                + Add a CPU to Team {team + 1}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
