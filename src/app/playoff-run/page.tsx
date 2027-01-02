"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon, { IconText } from "@/components/ui/Icon";
import RosterTabs from "@/components/draft/RosterTabs";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import GameInfoButtons from "@/components/play/GameInfoButtons";
import { takenFrom } from "@/components/draft/PoolPlayersSheet";
import Link from "next/link";
import BidInput from "@/components/draft/BidInput";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import GameNav from "@/components/play/GameNav";
import VisualBracket from "@/components/group/VisualBracket";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import PlayerCard from "@/components/draft/PlayerCard";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import RosterSlot from "@/components/draft/RosterSlot";
import SeatCourt from "@/components/draft/SeatCourt";
import { ROSTER_POSITIONS, ROSTER_SIZE } from "@/domain/types";
import { chemistryBoost, chemistryBonuses, teammatePairs } from "@/domain/draft/chemistry";
import {
  cpuTierColor,
  DIFFICULTY_LABELS,
  normalizeDifficulty,
  type CpuDifficulty,
  type CpuTier,
} from "@/domain/cpu/cpu";
import { groupBrainBid } from "@/domain/cpu/groupBrain";
import { pickSlotFromOptions, type DraftState, type HistoryEntry } from "@/domain/draft/draft";
import {
  createGroupDraft,
  type BracketSeries,
  groupBidders,
  groupCurrentPlayer,
  groupOpenSlots,
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  playBracket,
  resolveGroupRound,
  startGroupRounds,
  type GroupAction,
  type GroupHistoryEntry,
  type GroupResults,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { jerseyNumber } from "@/domain/types";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { getPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { seedBrowserGame } from "@/domain/rng";
import { resumableState, useSaveActiveState } from "@/hooks/activeGame";
import { teamStrength, type SeriesResult } from "@/domain/simulation/simulation";
import TierRating from "@/components/ui/TierRating";
import type { CategoryId } from "@/domain/types";
import { useScrollIntoView } from "@/hooks/useScrollIntoView";
import PageSkeleton from "@/components/ui/PageSkeleton";
import CenteredMessage from "@/components/ui/CenteredMessage";
import { kitSeason } from "@/domain/players/jerseyEras";
import { surname } from "@/domain/players/names";

/** Its draft is saved at every step, so a refresh picks it up where it was (src/data/activeGame). A solo run can't be resigned. */
const GAME = { mode: "playoff-run", label: "Playoff Run", solo: true };

export default function PlayoffRunPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlayoffRunInner />
    </Suspense>
  );
}

/**
 * Playoff Run: a 16-GM draft — you and 15 CPU GMs bidding on one shared pool
 * of 80 players — then every team is seeded by rating into a 16-team bracket
 * of 7-game series. Runs on the group draft engine (src/domain/pvp/groupDraft): the
 * highest bid wins, ties and double passes go by waiver priority, and once
 * one GM is the only one still drafting they get the rest free.
 */
const ME = 0;
const SEATS = 16;
const ROUND_NAMES = ["Round of 16", "Quarterfinals", "Semifinals", "Finals"] as const;
const REVEAL_MS = 1900;
/** The fifteen CPU GMs, weakest to toughest: two at each level, and a third Legend. */
const CPU_GMS: { name: string; difficulty: CpuDifficulty }[] = [
  { name: "Rivera", difficulty: "rookie" },
  { name: "Mbeki", difficulty: "rookie" },
  { name: "Okafor", difficulty: "pro" },
  { name: "Halvorsen", difficulty: "pro" },
  { name: "Lindqvist", difficulty: "starter" },
  { name: "Moreau", difficulty: "starter" },
  { name: "Brooks", difficulty: "all-star" },
  { name: "Castellanos", difficulty: "all-star" },
  { name: "Tanaka", difficulty: "superstar" },
  { name: "Novak", difficulty: "superstar" },
  { name: "Delgado", difficulty: "hall-of-fame" },
  { name: "Achebe", difficulty: "hall-of-fame" },
  { name: "Whitfield", difficulty: "legend" },
  { name: "Kowalski", difficulty: "legend" },
  { name: "Sato", difficulty: "legend" },
];

/** Puts every won-but-unplaced player in his least-penalty slot, for every GM. */
function placeAll(state: GroupState): GroupState {
  let s = state;
  for (let seat = 0; seat < s.seats.length; seat++) {
    for (let guard = 0; guard < 10; guard++) {
      const entry = groupToPlace(s, seat);
      if (!entry) break;
      s = placeGroupPick(s, seat, pickSlotFromOptions(entry.player.positions, groupPlacementOptions(s, seat)));
    }
  }
  return s;
}

/** Each CPU GM's move on the player up now (src/domain/cpu/groupBrain, at its level). */
function cpuActions(state: GroupState): Record<number, GroupAction> {
  if (!groupCurrentPlayer(state)) return {};
  const actions: Record<number, GroupAction> = {};
  for (const seat of groupBidders(state)) {
    if (seat === ME) continue;
    actions[seat] = groupBrainBid(state, seat, CPU_GMS[seat - 1].difficulty);
  }
  return actions;
}

/**
 * The draft board's header card: the format as three tiles (field, your
 * waiver priority, the bracket) over a draft-progress bar.
 */
function PlayoffHeader({
  priority,
  seats,
  drafted,
  total,
}: {
  priority: number;
  seats: number;
  drafted: number;
  total: number;
}) {
  const tiles = [
    { big: `${seats} GMs`, small: `you + ${seats - 1} CPUs, one pool` },
    { big: `#${priority} of ${seats}`, small: "your waiver priority (wins ties)" },
    { big: `${Math.ceil(Math.log2(Math.max(2, seats)))} rounds`, small: "bracket after the draft" },
  ];
  const pct = total > 0 ? Math.round((100 * drafted) / total) : 0;
  return (
    <div className="overflow-hidden rounded-2xl border border-rose-400/20 bg-rose-400/[0.03]">
      <div className="grid grid-cols-3 divide-x divide-rose-400/15">
        {tiles.map((t) => (
          <div key={t.small} className="px-2 py-2.5 text-center">
            <p className="font-num text-sm font-bold text-rose-200 sm:text-base">
              <IconText text={t.big} />
            </p>
            <p className="mt-0.5 text-3xs leading-tight text-neutral-500 sm:text-2xs">{t.small}</p>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 border-t border-rose-400/15 px-3 py-2.5 sm:px-4">
        <Eyebrow as="span" size="xs" className="shrink-0 text-neutral-500">
          Draft
        </Eyebrow>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-800">
          <div className="h-full rounded-full bg-rose-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 font-num text-2xs text-neutral-400">
          {total - drafted} of {total} left
        </span>
      </div>
    </div>
  );
}

/** Plays rounds with no human move left (your roster is full) straight through. */
function playOut(state: GroupState): GroupState {
  let s = state;
  for (let guard = 0; guard < 200 && !s.done && !groupBidders(s).includes(ME); guard++) {
    s = placeAll(resolveGroupRound(s, cpuActions(s)));
  }
  return s;
}

/** The group history as two-sided rounds from your seat: your bid vs the best rival bid. */
function toHistory(state: GroupState): HistoryEntry[] {
  return state.history.map((h): HistoryEntry => {
    const mine = h.bids.find((b) => b.seat === ME);
    const rivals = h.bids.filter((b) => b.seat !== ME && !b.passed);
    const topRival = rivals.reduce((max, b) => Math.max(max, b.amount), 0);
    return {
      player: h.player,
      userBid: mine && !mine.passed ? mine.amount : 0,
      cpuBid: topRival,
      userPassed: !mine || mine.passed,
      cpuPassed: rivals.length === 0,
      winner: h.winner === null ? null : h.winner === ME ? "user" : "cpu",
      amountPaid: h.amountPaid,
      tie: h.how === "requeued" || h.how === "priority",
      coinFlip: false,
      round: h.round,
      autoAwarded: h.how === "free",
    };
  });
}

/** A bracket series seen from your side (series results are from seat a's side). */
function mySeries(s: SeriesResult, iAmA: boolean): SeriesResult {
  if (iAmA) return s;
  return {
    ...s,
    games: s.games.map((g) => ({ ...g, userScore: g.cpuScore, cpuScore: g.userScore, userWin: !g.userWin })),
    userWins: s.cpuWins,
    cpuWins: s.userWins,
    winner: s.winner === "user" ? "cpu" : "user",
  };
}

const nameOf = (state: GroupState, seat: number) => (seat === ME ? "You" : state.seats[seat].name);

function RoundReveal({ h, state }: { h: GroupHistoryEntry; state: GroupState }) {
  const bids = [...h.bids].sort((a, b) => (a.passed ? -1 : a.amount) - (b.passed ? -1 : b.amount)).reverse();
  const outcome =
    h.how === "requeued"
      ? "Everyone passed — back of the line."
      : h.how === "free"
        ? `${nameOf(state, h.winner!)} ${h.winner === ME ? "get" : "gets"} him free.`
        : h.winner === ME
          ? `You win him for $${h.amountPaid}!${h.how === "priority" ? " (tie → priority)" : ""}`
          : `${nameOf(state, h.winner!)} wins him for $${h.amountPaid}.${h.how === "priority" ? " (tie → priority)" : ""}`;
  return (
    <div className="flex w-full animate-pop flex-col items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-5 text-center">
      <div className="flex items-center gap-2.5">
        <PlayerSilhouette
          teams={h.player.teams}
          season={kitSeason(h.player)}
          number={jerseyNumber(h.player)}
          name={h.player.name}
          className="h-10 w-10"
        />
        <p className="font-player text-sm text-neutral-400">{h.player.name}</p>
      </div>
      <div className="grid w-full grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {bids.map((b) => (
          <div
            key={b.seat}
            className={`flex items-center justify-between rounded-md px-2 py-0.5 ${
              b.seat === h.winner
                ? "bg-brand-500/10 font-bold text-brand-300"
                : b.seat === ME
                  ? "text-white"
                  : "text-neutral-400"
            }`}
          >
            <span className="truncate">{nameOf(state, b.seat)}</span>
            <span className="font-money">{b.passed ? "Pass" : `$${b.amount}`}</span>
          </div>
        ))}
      </div>
      <p
        className={`text-base font-bold ${
          h.winner === ME ? "text-brand-400" : h.winner === null ? "text-neutral-400" : "text-red-400"
        }`}
      >
        <IconText text={outcome} />
      </p>
    </div>
  );
}

// Columns: # · rating · player · your bid · top rival bid (wider screens) · who won it.
const GROUP_GRID =
  "grid grid-cols-[1.5rem_1.75rem_minmax(0,1fr)_2.75rem_5.5rem] items-center gap-1.5 sm:grid-cols-[1.75rem_2rem_minmax(0,1fr)_3.25rem_3.75rem_8.5rem] sm:gap-2";

/** Every pick of the 16-GM draft so far, latest first. */
function GroupHistory({ state, defaultOpen = true }: { state: GroupState; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  if (state.history.length === 0) return null;
  const badge = (text: string, tone: "amber" | "grey") => (
    <span
      className={`rounded-full px-1.5 py-0.5 text-xs ${tone === "amber" ? "bg-brand-900/40 font-semibold text-brand-300" : "bg-neutral-700/60 text-neutral-400"}`}
    >
      {text}
    </span>
  );
  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
        aria-expanded={open}
      >
        <Eyebrow as="span" size="lg" className="text-rose-400">
          Draft History
        </Eyebrow>
        <span className="text-neutral-500">
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>
      {open && (
        <div className="border-t border-neutral-800 px-2 py-3 sm:px-4">
          <div
            className={`${GROUP_GRID} px-2 pb-1.5 text-3xs font-bold uppercase tracking-wider text-neutral-600 sm:px-3`}
          >
            <span className="text-center">#</span>
            <span className="text-center">Ovr</span>
            <span>Player</span>
            <span className="text-center">You</span>
            <span className="hidden text-center sm:block">Top rival</span>
            <span className="text-right">Won by</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {[...state.history].reverse().map((h) => {
              const mine = h.bids.find((b) => b.seat === ME);
              const rivalBids = h.bids.filter((b) => b.seat !== ME && !b.passed);
              const topRival = rivalBids.length ? Math.max(...rivalBids.map((b) => b.amount)) : null;
              const iWon = h.winner === ME;
              const iLost = !iWon && h.winner !== null && mine && !mine.passed && h.how !== "free";
              return (
                <div
                  key={h.round}
                  className={`${GROUP_GRID} rounded-xl px-2 py-2 sm:px-3 ${
                    iWon
                      ? "border border-green-900/30 bg-green-950/20"
                      : h.how === "requeued"
                        ? "border border-yellow-900/30 bg-yellow-950/20"
                        : iLost
                          ? "border border-red-900/30 bg-red-950/20"
                          : "bg-neutral-800/30"
                  }`}
                >
                  <span className="flex h-6 w-6 items-center justify-center justify-self-center rounded-full bg-neutral-700/60 text-2xs font-bold text-neutral-300">
                    {h.round}
                  </span>
                  <TierRating rating={h.player.rating} className="text-center font-rating text-sm font-bold" />
                  <span className="font-player truncate text-sm font-medium text-neutral-100">{h.player.name}</span>
                  <span className="flex justify-center">
                    {h.how === "free" || !mine ? (
                      <span className="text-xs text-neutral-600">–</span>
                    ) : mine.passed ? (
                      badge("pass", "grey")
                    ) : (
                      badge(`$${mine.amount}`, mine.amount > 0 ? "amber" : "grey")
                    )}
                  </span>
                  <span className="hidden justify-center sm:flex">
                    {h.how === "free" ? (
                      <span className="text-xs text-neutral-600">–</span>
                    ) : topRival === null ? (
                      badge("pass", "grey")
                    ) : (
                      badge(`$${topRival}`, topRival > 0 ? "amber" : "grey")
                    )}
                  </span>
                  <span
                    className={`truncate text-right text-xs ${iWon ? "font-semibold text-green-400" : h.winner === null ? "text-yellow-500" : "text-neutral-300"}`}
                  >
                    <IconText
                      text={
                        h.how === "requeued"
                          ? "↩ Re-queued"
                          : `${iWon ? "✓ You" : nameOf(state, h.winner!)} · ${h.how === "free" ? "free" : `$${h.amountPaid}`}`
                      }
                    />
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function FieldPanel({ state }: { state: GroupState }) {
  return (
    <div className="flex flex-col gap-2">
      {state.seats.slice(1).map((seat, i) => {
        const gm = CPU_GMS[i];
        const players = seat.roster.filter(Boolean);
        return (
          <div key={gm.name} className="rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold text-white">{gm.name}</span>
              <Eyebrow as="span" size="xs" className="shrink-0" style={{ color: cpuTierColor(gm.difficulty) }}>
                {DIFFICULTY_LABELS[gm.difficulty]}
              </Eyebrow>
            </div>
            <div className="mt-0.5 flex items-center justify-between text-2xs text-neutral-500">
              <span className="font-money text-brand-400">${seat.budget}</span>
              <span>{players.length}/5</span>
            </div>
            {players.length > 0 && (
              <p className="mt-1 truncate text-2xs text-neutral-400">
                {players.map((e, j) => (
                  <span key={j} className="mr-1.5">
                    {surname(e!.player.name)} <TierRating rating={e!.player.rating} />
                  </span>
                ))}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function PlayoffRunInner() {
  const canPlay = useOwnedPools();
  const [state, setState] = useState<GroupState | null>(null);
  const [reveal, setReveal] = useState<GroupHistoryEntry | null>(null);
  const [results, setResults] = useState<GroupResults | null>(null);
  // The bracket series being shown below (null: the one that decided your run).
  const [pick, setPick] = useState<{ round: number; index: number } | null>(null);
  // Phones show one panel at a time: your roster or the other 7 GMs.
  const [rosterTab, setRosterTab] = useState<"mine" | "field">("mine");
  const initRef = useRef(false);
  useSaveActiveState(GAME, state, !!state?.done);

  const start = useCallback(() => {
    seedBrowserGame(`playoff-${Date.now()}`);
    const category = pickRandomPool(SEATS * 5, canPlay) as CategoryId;
    const members = [{ userId: "you", name: "You" }, ...CPU_GMS.map((g, i) => ({ userId: `cpu-${i}`, name: g.name }))];
    setState(placeAll(startGroupRounds(createGroupDraft(category, getPool(category), members))));
    setReveal(null);
    setResults(null);
    setPick(null);
    window.scrollTo(0, 0);
  }, [canPlay]);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    // Left mid-draft: pick it back up.
    const saved = resumableState(GAME.mode) as GroupState | null;
    if (saved) setState(saved);
    else start();
  }, [start]);

  const act = useCallback(
    (action: GroupAction) => {
      if (!state || state.done || reveal) return;
      const next = placeAll(resolveGroupRound(state, { ...cpuActions(state), [ME]: action }));
      setState(next);
      setReveal(next.history[next.history.length - 1] ?? null);
    },
    [state, reveal],
  );

  // After the reveal: carry on, playing out the rest if your roster is full.
  useEffect(() => {
    if (!reveal) return;
    if (reveal.winner === ME) import("@/components/ui/sounds").then((m) => m.playBidWin()).catch(() => {});
    else if (reveal.winner !== null) import("@/components/ui/sounds").then((m) => m.playBidLoss()).catch(() => {});
    const t = setTimeout(() => {
      setReveal(null);
      setState((s) => (s ? playOut(s) : s));
    }, REVEAL_MS);
    return () => clearTimeout(t);
  }, [reveal]);

  // Out of money: no choice left, so bid $0 automatically.
  const current = state ? groupCurrentPlayer(state) : null;
  const myBudget = state?.seats[ME].budget ?? 0;
  useEffect(() => {
    if (state && !state.done && !reveal && current && myBudget <= 0 && groupBidders(state).includes(ME)) {
      act({ passed: false, amount: 0 });
    }
  }, [state, reveal, current, myBudget, act]);

  // Draft over: seed and play the bracket.
  useEffect(() => {
    if (state?.done && !results && !reveal) setResults(playBracket(state));
  }, [state, results, reveal]);

  const centerRef = useScrollIntoView<HTMLDivElement>(state ? `${state.history.length}-${reveal ? "r" : "b"}` : null);

  const myChem = useMemo(() => {
    if (!state) return null;
    const roster = state.seats[ME].roster;
    const slots = new Set<number>();
    teammatePairs(roster, state.category).forEach((info) => info.slots.forEach((s) => slots.add(s)));
    return { bonuses: chemistryBonuses(roster, state.category), slots };
  }, [state]);

  if (!state || !myChem) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the playoffs…
      </CenteredMessage>
    );
  }

  // ── Draft ────────────────────────────────────────────────────────
  if (!results) {
    const me = state.seats[ME];
    const richest = Math.max(...state.seats.slice(1).map((s) => s.budget));
    const left = (state.queue ?? []).length;
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[1180px] flex-col">
        <div className="sticky top-0 z-sticky border-b border-neutral-800 bg-background/90 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <div className="flex flex-col">
              <span className="text-xs text-neutral-500">You</span>
              <span className="font-money text-lg font-bold text-brand-400">${me.budget}</span>
              <span className="text-2xs text-neutral-500">{groupOpenSlots(state, ME)} slots left</span>
            </div>
            <div className="text-center">
              <Link href="/" className="text-sm font-bold tracking-wide text-white transition hover:text-brand-400">
                Courtside GM
              </Link>
              <p className="text-2xs text-neutral-500">
                <Icon name="trophy" /> Playoff Run · <PoolLabel id={state.category} />
              </p>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-xs text-neutral-500">{CPU_GMS.length} CPU GMs</span>
              <span className="font-money text-lg font-bold text-brand-400">${richest}</span>
              <span className="text-2xs text-neutral-500">richest rival</span>
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-6 px-4 py-6">
          <GameInfoButtons
            mode="playoff-run"
            poolId={state.category}
            taken={takenFrom(
              state.seats.map((s, i) => ({
                name: i === ME ? "You" : s.name,
                mine: i === ME,
                roster: [...s.roster, ...(s.pending ?? [])],
              })),
            )}
            className="-mb-3"
          />
          <PlayoffHeader
            priority={state.priority.indexOf(ME) + 1}
            seats={state.seats.length}
            drafted={state.pool.length - left}
            total={state.pool.length}
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            {/* One panel at a time, switched with tabs: your roster standing on a court as cards (as in every 1v1:
                DraftBoard), or the field; the player up and the bid pad beside it (above it on a phone). */}
            <div className="order-2 flex min-w-0 flex-col gap-3 md:order-1">
              <RosterTabs
                always
                value={rosterTab}
                onChange={setRosterTab}
                tabs={[
                  {
                    id: "mine",
                    label: "Your Roster",
                    meta: `${me.roster.filter(Boolean).length}/${me.roster.length}`,
                    activeClass: "bg-brand-500/15 text-brand-400",
                  },
                  {
                    id: "field",
                    label: "The Field",
                    meta: `${state.seats.length - 1} GMs`,
                    activeClass: "bg-neutral-800 text-neutral-200",
                  },
                ]}
              />
              {rosterTab === "mine" ? (
                <SeatCourt
                  court={undefined}
                  labels={me.roster.slice(0, ROSTER_SIZE).map((_, i) => ROSTER_POSITIONS[i])}
                  seats={me.roster.slice(0, ROSTER_SIZE).map((entry, i) => (
                    <RosterSlot
                      key={i}
                      entry={entry}
                      index={i}
                      chemistrySlots={myChem.slots}
                      chemistryBonus={myChem.bonuses[i]}
                      category={state.category}
                      look="card"
                    />
                  ))}
                />
              ) : (
                <FieldPanel state={state} />
              )}
            </div>

            <div ref={centerRef} className="order-1 flex min-w-0 flex-col items-center gap-4 md:order-2">
              {reveal ? (
                <RoundReveal h={reveal} state={state} />
              ) : current && groupBidders(state).includes(ME) ? (
                <>
                  <PlayerCard player={current} showRating size="md" />
                  <BidInput
                    key={`${current.id}-${state.history.length}`}
                    budget={me.budget}
                    opponentBudget={richest}
                    disabled={me.budget <= 0}
                    disabledReason="You're out of budget — you'll automatically bid $0 on the rest."
                    onSubmit={(amount) => act({ passed: false, amount })}
                    onPass={() => act({ passed: true, amount: 0 })}
                    timed={false}
                  />
                  <GameNav />
                </>
              ) : (
                <p className="py-10 text-sm text-neutral-500">The CPU GMs are finishing the draft…</p>
              )}
            </div>
          </div>

          <GroupHistory state={state} />
        </div>
      </main>
    );
  }

  // ── Results ──────────────────────────────────────────────────────
  // Your run: every series you played, and the one that decided it (the
  // Finals, or the round you went out in).
  const mine = results.rounds
    .flatMap((round, r) => round.map((s, i) => ({ s, r, i })))
    .filter(({ s }) => s.b !== null && (s.a === ME || s.b === ME));
  const { s: deciding, r: roundIdx, i: decidingIdx } = mine[mine.length - 1];
  const iAmA = deciding.a === ME;
  const oppSeat = iAmA ? (deciding.b as number) : deciding.a;
  const series = mySeries(deciding.series as SeriesResult, iAmA);
  const champion = results.champion === ME;
  const roundName = ROUND_NAMES[roundIdx] ?? "Finals";
  const roundsWon = champion ? ROUND_NAMES.length : roundIdx;
  const oppName = state.seats[oppSeat].name;
  const myRoster = state.seats[ME].roster;
  const oppRoster = state.seats[oppSeat].roster;
  const strengthOf = (seat: number) =>
    teamStrength(state.seats[seat].roster) + chemistryBoost(state.seats[seat].roster, state.category);
  const userStrength = strengthOf(ME);
  const oppStrength = strengthOf(oppSeat);
  const history = toHistory(state);
  // Each series you played is a rated game against that GM's level.
  const run = mine.map(({ s }) => ({
    tier: normalizeDifficulty(CPU_GMS[(s.a === ME ? (s.b as number) : s.a) - 1].difficulty) as CpuTier,
    won: s.winner === ME,
  }));

  // The series on show: any in the bracket (your deciding one to start). Seen
  // from your side when you're in it, otherwise from the higher seed's.
  const view = pick ?? { round: roundIdx, index: decidingIdx };
  const shownSeries = results.rounds[view.round]?.[view.index] ?? deciding;
  const meIn = shownSeries.a === ME || shownSeries.b === ME;
  const leftSeat = meIn ? ME : shownSeries.a;
  const rightSeat = meIn ? oppOf(shownSeries) : (shownSeries.b as number);
  const viewSeries = mySeries(shownSeries.series as SeriesResult, shownSeries.a === leftSeat);
  const leftName = leftSeat === ME ? "You" : state.seats[leftSeat].name;
  const rightName = state.seats[rightSeat].name;
  const shown: DraftState = {
    category: state.category,
    pool: state.pool,
    queue: [],
    currentPlayer: null,
    userBudget: state.seats[leftSeat].budget,
    cpuBudget: state.seats[rightSeat].budget,
    userRoster: state.seats[leftSeat].roster,
    cpuRoster: state.seats[rightSeat].roster,
    phase: "done",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    tieCounts: {},
    autoAward: null,
    history,
    humans: ["user"],
    pendingSide: null,
    difficulty: "starter",
  };
  const labels = ["PG", "SG", "SF", "PF", "C"];
  const mySeed = results.seeds.indexOf(ME) + 1;

  function oppOf(s: BracketSeries): number {
    return s.a === ME ? (s.b as number) : s.a;
  }

  return (
    <ModeResults
      draft={shown}
      series={viewSeries}
      opponent={rightName}
      userLabel={leftSeat === ME ? "Your Squad" : `${leftName}'s Squad`}
      courts={leftSeat === ME ? undefined : {}}
      selfName={leftName}
      historyOpponent="Field"
      historyView={<GroupHistory state={state} defaultOpen={false} />}
      seriesTitle={`${ROUND_NAMES[view.round] ?? "Finals"} · ${leftName} vs ${rightName}`}
      userStrength={strengthOf(leftSeat)}
      cpuStrength={strengthOf(rightSeat)}
      // The written recap is told from your side, so it's only for your own series.
      recapSeries={meIn ? viewSeries : undefined}
      resultText={
        view.round === roundIdx && view.index === decidingIdx
          ? champion
            ? `🏆 CHAMPIONS! ${series.userWins}-${series.cpuWins} IN THE FINALS`
            : `OUT IN THE ${roundName.toUpperCase()} ${series.userWins}-${series.cpuWins}`
          : `${shownSeries.winner === ME ? "YOU WIN" : `${state.seats[shownSeries.winner ?? leftSeat].name.toUpperCase()} WINS`} THE ${(ROUND_NAMES[view.round] ?? "Finals").toUpperCase()} ${Math.max(viewSeries.userWins, viewSeries.cpuWins)}-${Math.min(viewSeries.userWins, viewSeries.cpuWins)}`
      }
      status={
        <>
          <div
            className={`rounded-2xl border px-6 py-4 text-center ${
              champion ? "border-brand-500/40 bg-brand-500/5" : "border-red-500/40 bg-red-500/5"
            }`}
          >
            <Eyebrow className="text-neutral-400">
              <Icon name="trophy" /> Playoff Run · #{mySeed} seed
            </Eyebrow>
            <p className={`mt-1 text-xl font-title font-extrabold ${champion ? "text-brand-400" : "text-red-400"}`}>
              {champion ? "You won the bracket!" : `Eliminated in the ${roundName} by ${oppName}`}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {roundsWon} of {ROUND_NAMES.length} rounds won · {DIFFICULTY_LABELS[CPU_GMS[oppSeat - 1].difficulty]} CPU
              GM
            </p>
          </div>

          {/* The whole bracket, right under your result: tap any series to see its games. */}
          <div className="mt-6">
            <h2 className="text-center text-2xl font-cardtitle font-extrabold text-white">The Bracket</h2>
            <p className="mb-4 mt-1 text-center text-xs text-neutral-500">
              Every series is its own best-of-7 · tap one to see its games and box scores
            </p>
            <VisualBracket
              results={results}
              state={state}
              mySeat={ME}
              selected={view}
              onSelect={(round, index) => setPick({ round, index })}
            />
          </div>
        </>
      }
      save={
        <ModeSaveIndicator
          difficulty="starter"
          run={run}
          params={{
            mode: "playoff-run",
            category: state.category,
            userRoster: serializeModeRoster(myRoster, labels),
            cpuRoster: serializeModeRoster(oppRoster, labels),
            userAvgRating: userStrength,
            cpuAvgRating: oppStrength,
            seriesResult: `${roundsWon}-${champion ? 0 : 1}`,
            userWon: champion,
            draftHistory: historyOf(history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={<ResultActions origin="home" mode="playoff-run" onRunItBack={start} />}
    ></ModeResults>
  );
}
