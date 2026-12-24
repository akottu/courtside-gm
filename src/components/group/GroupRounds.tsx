"use client";

import { useEffect, useRef, useState } from "react";
import GameNav from "@/components/play/GameNav";
import { backTargetOf } from "@/components/play/BackButton";
import RosterTabs from "@/components/draft/RosterTabs";
import RosterSlot from "@/components/draft/RosterSlot";
import SeatCourt from "@/components/draft/SeatCourt";
import { ROSTER_POSITIONS, ROSTER_SIZE } from "@/domain/types";
import type { GroupMatchRow, GroupMemberRow, RoundBid } from "@/hooks/groupClient";
import { groupOpenSlots, groupPlacementOptions, groupToPlace, type GroupState } from "@/domain/pvp/groupDraft";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { useScrollIntoView } from "@/hooks/useScrollIntoView";
import { teamMoney, teamSeats } from "@/domain/pvp/tagTeam";
import GroupTopBar from "./GroupTopBar";
import RoundsHeader from "./RoundsHeader";
import RoundReveal from "./RoundReveal";
import GroupFieldPanel from "./GroupFieldPanel";
import TeamRosterPanel from "./TeamRosterPanel";
import GroupDraftHistory from "./GroupDraftHistory";
import GroupBidArea from "./GroupBidArea";
import GroupInfoButtons from "./GroupInfoButtons";
import { takenFrom } from "@/components/draft/PoolPlayersSheet";

/** A GM's name without its CPU level, for the top bar: "CPU 2 (All-NBA)" → "CPU 2". */
const shortName = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, "");

/** How long a settled player's bids show, big, before the next player comes up (a tap skips it). */
const REVEAL_MS = 2800;

/**
 * A round-by-round group draft in progress, laid out like every draft: your
 * money top left, your roster on the left, the player up and your bid in the
 * middle, the rest of the field (in Tag Team, the other team's roster) on the
 * right. After each player, every bid is shown before the next one comes up.
 */
export default function GroupRounds({
  match,
  state,
  members,
  userId,
  myBid,
  roundBids,
  busy,
  errorLine,
  onBid,
  onTimeout,
  onPlace,
}: {
  match: GroupMatchRow;
  state: GroupState;
  members: GroupMemberRow[];
  userId: string;
  myBid: { passed: boolean; amount: number } | null;
  /** The bids in on the player up that you may see: yours and, in Tag Team, your teammates'. */
  roundBids: RoundBid[];
  busy: boolean;
  errorLine: React.ReactNode;
  onBid: (passed: boolean, amount?: number) => void;
  onTimeout: () => void;
  onPlace: (slot: number) => void;
}) {
  const me = state.seats.findIndex((s) => s.userId === userId);
  const mine = state.seats[me];
  const teams = state.teams;
  const myTeam = teams && me >= 0 ? teams[me] : null;
  const median = state.rule === "median";
  const [panel, setPanel] = useState<"mine" | "others">("mine");

  // A player settled while you watch: his bids show big for a moment.
  const [revealing, setRevealing] = useState<number | null>(null);
  const seen = useRef(state.history.length);
  useEffect(() => {
    if (state.history.length > seen.current) {
      const last = state.history[state.history.length - 1];
      if (last && last.how !== "free") setRevealing(state.history.length);
    }
    seen.current = state.history.length;
  }, [state.history]);
  useEffect(() => {
    if (revealing === null) return;
    const t = setTimeout(() => setRevealing(null), REVEAL_MS);
    return () => clearTimeout(t);
  }, [revealing]);
  const centerRef = useScrollIntoView<HTMLDivElement>(state.history.length);

  const lastBid = [...state.history].reverse().find((h) => h.how !== "free");
  const toPlace = me >= 0 ? groupToPlace(state, me) : null;
  const options = me >= 0 ? groupPlacementOptions(state, me) : [];
  const openCount = mine ? mine.roster.filter((e) => e === null).length : 0;
  const penaltyMode = Boolean(toPlace) && options.length === openCount;
  const drafted = state.history.filter((h) => h.how !== "requeued").length;
  const others = state.seats.filter((_, i) => i !== me);

  const richest = Math.max(0, ...others.map((s) => s.budget));
  const topLeft = teams
    ? {
        label: "Your team",
        amount: teamMoney(state, myTeam ?? 0),
        note: teamSeats(state, myTeam ?? 0).map(
          (seat) => `${seat === me ? "You" : shortName(state.seats[seat].name)} $${state.seats[seat].budget}`,
        ),
      }
    : { label: "You", amount: mine?.budget ?? 0, note: `${me >= 0 ? groupOpenSlots(state, me) : 0} slots left` };
  const topRight = teams
    ? {
        label: "Their team",
        amount: teamMoney(state, 1 - (myTeam ?? 0)),
        note: teamSeats(state, 1 - (myTeam ?? 0)).map(
          (seat) => `${shortName(state.seats[seat].name)} $${state.seats[seat].budget}`,
        ),
      }
    : { label: `${others.length} other GMs`, amount: richest, note: "richest rival" };
  const n = state.seats.length;
  const tiles = teams
    ? [
        { big: `${teamSeats(state, 0).length} v ${teamSeats(state, 1).length}`, small: "GMs a side, one roster each" },
        { big: "Bids add up", small: "your team's bid; each pays their own part" },
        { big: "Best-of-7", small: "one series after the draft" },
      ]
    : [
        { big: `${n} GMs`, small: "one pool, five players each" },
        median
          ? { big: "Middle bid wins", small: "not the highest; bids are hidden" }
          : { big: `#${state.priority.indexOf(me) + 1} of ${n}`, small: "your tie priority" },
        { big: `${Math.ceil(Math.log2(Math.max(2, n)))} rounds`, small: "playoff bracket after the draft" },
      ];
  const title = teams ? "🤝 Tag Team" : median ? "🎯 Read the Room" : "🏆 Group draft";

  return (
    <>
      <GroupTopBar left={topLeft} right={topRight} title={title} category={match.category} />
      <main className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-4 py-6">
        <GroupInfoButtons
          taken={takenFrom(
            state.seats.map((s, i) => ({
              name: i === me ? "You" : s.name,
              mine: i === me,
              roster: [...s.roster, ...(s.pending ?? [])],
            })),
          )}
        />
        <RoundsHeader tiles={tiles} drafted={drafted} total={state.pool.length} />

        <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          {/* One panel at a time, switched with tabs: your roster standing on a court as cards (as in every 1v1:
              DraftBoard), or the field; the player up and the bids beside it (above it on a phone). */}
          <div className="order-2 flex min-w-0 flex-col gap-3 md:order-1">
            <RosterTabs
              always
              value={panel}
              onChange={setPanel}
              tabs={[
                {
                  id: "mine",
                  label: teams ? "Your Team" : "Your Roster",
                  meta: `${mine?.roster.filter(Boolean).length ?? 0}/${mine?.roster.length ?? 5}`,
                  activeClass: "bg-brand-500/15 text-brand-400",
                },
                {
                  id: "others",
                  label: teams ? "Their Team" : "The Field",
                  meta: teams ? `$${topRight.amount}` : `${others.length} GMs`,
                  activeClass: "bg-neutral-800 text-neutral-200",
                },
              ]}
            />
            {panel === "mine" ? (
              teams && myTeam !== null ? (
                <TeamRosterPanel state={state} team={myTeam} me={me} category={match.category} />
              ) : (
                <>
                  <SeatCourt
                    court={undefined}
                    labels={(mine?.roster ?? []).slice(0, ROSTER_SIZE).map((_, i) => ROSTER_POSITIONS[i])}
                    seats={(mine?.roster ?? []).slice(0, ROSTER_SIZE).map((entry, i) => (
                      <RosterSlot
                        key={i}
                        entry={entry}
                        index={i}
                        category={match.category}
                        placeable={Boolean(toPlace) && options.includes(i) && !busy}
                        penalty={penaltyMode && toPlace ? penaltyForSlot(toPlace.player.positions, i) : undefined}
                        onPlace={onPlace}
                        look="card"
                      />
                    ))}
                  />
                  <p className="text-2xs text-neutral-600">
                    When only one slot makes sense, your player goes there on their own.
                  </p>
                </>
              )
            ) : teams && myTeam !== null ? (
              <TeamRosterPanel state={state} team={1 - myTeam} me={me} category={match.category} />
            ) : (
              <GroupFieldPanel match={match} state={state} members={members} me={me} />
            )}
          </div>

          <div ref={centerRef} className="order-1 flex min-w-0 flex-col items-center gap-4 md:order-2">
            {revealing !== null && lastBid ? (
              <>
                <RoundReveal key={lastBid.round} entry={lastBid} state={state} me={me} big />
                <button
                  type="button"
                  onClick={() => setRevealing(null)}
                  className="text-xs font-semibold text-neutral-400 underline-offset-2 hover:text-white hover:underline"
                >
                  Next player
                </button>
              </>
            ) : (
              <>
                {lastBid && <RoundReveal key={lastBid.round} entry={lastBid} state={state} me={me} />}
                <GroupBidArea
                  match={match}
                  state={state}
                  members={members}
                  userId={userId}
                  myBid={myBid}
                  roundBids={roundBids}
                  busy={busy}
                  toPlace={toPlace}
                  penaltyMode={penaltyMode}
                  onBid={onBid}
                  onTimeout={onTimeout}
                />
              </>
            )}
            <GameNav origin={backTargetOf(match)} />
            {errorLine}
          </div>
        </div>

        <GroupDraftHistory state={state} me={me} />
      </main>
    </>
  );
}
