"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Icon, { EmojiIcon } from "@/components/Icon";
import { PoolLabel } from "@/components/TeamBadge";
import RatingLine from "@/components/RatingLine";
import BackButton, { backTargetOf } from "@/components/play/BackButton";
import DraftBoard from "@/components/draft/DraftBoard";
import { ResultButton } from "@/components/draft/ModeResults";
import LiveClock from "@/components/play/LiveClock";
import PlayerCard from "@/components/PlayerCard";
import SiteHeader from "@/components/SiteHeader";
import GroupGauntletLegacy from "@/components/group/GroupGauntletLegacy";
import { announcePlayed } from "@/lib/AchievementsContext";
import type { DraftState } from "@/lib/draft";
import { groupAction, type GroupMatchRow, type GroupMemberRow } from "@/lib/groupClient";
import {
  aliveEntries,
  eliminationRoundTier,
  eliminationStandings,
  gauntletStrength,
  isElimination,
  roundToPlay,
  type EliminationInfo,
  type GauntletEntry,
  type GauntletMove,
  type GauntletRoundLog,
  type GauntletState,
} from "@/lib/groupGauntlet";

// Same pacing as the single-player screens (lib/useModeDraft).
const REVEAL_MS = 1700;
const COIN_FLIP_MS = 3200;
const FREE_AWARD_MS = 1600;
const AUTO_BID_MS = 500;

const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const money = (n: number | undefined) => `$${n ?? 0}`;

function frameDelay(s: DraftState): number {
  if (s.phase === "revealing") return s.reveal?.coinFlip ? COIN_FLIP_MS : REVEAL_MS;
  if (s.phase === "auto-awarding") return FREE_AWARD_MS;
  return AUTO_BID_MS;
}

type Props = { match: GroupMatchRow; members: GroupMemberRow[]; userId: string; refresh: () => void };

/** Group Gauntlet: the elimination format, or the old ladder for groups started before it. */
export default function GroupGauntlet(props: Props) {
  if (!isElimination(props.match.gauntlet)) return <GroupGauntletLegacy {...props} />;
  return <EliminationGauntlet {...props} />;
}

type G = GauntletState & { elimination: EliminationInfo };

/**
 * The Cut (stored as the "gauntlet" group mode): last GM standing. Each round everyone still in drafts the same pool against
 * the same CPU; the lowest team score is cut. Every bid goes to the server
 * (lib/groupGauntletServer), which sends back the draft up to your next
 * decision; the reveals play back here at the usual pace.
 */
function EliminationGauntlet({ match, members, userId, refresh }: Props) {
  const g = match.gauntlet as G;
  const me = g.players.find((p) => p.userId === userId) ?? null;
  const [playing, setPlaying] = useState<{ round: number; draft: DraftState; version: number } | null>(null);
  const [finished, setFinished] = useState<{ round: number; draft: DraftState; log: GauntletRoundLog } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (match.status === "done") announcePlayed();
  }, [match.status]);

  const open = useCallback(async () => {
    setError(null);
    setBusy(true);
    const res = await groupAction({ op: "gauntlet_play", id: match.id });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      refresh();
      return;
    }
    setFinished(null);
    setPlaying(res.data as unknown as { round: number; draft: DraftState; version: number });
    window.scrollTo(0, 0);
  }, [match.id, refresh]);

  const move = useCallback(
    async (m: GauntletMove) => {
      if (!playing || busyRef.current) return;
      busyRef.current = true;
      setError(null);
      const res = await groupAction({ op: "gauntlet_move", id: match.id, round: playing.round, version: playing.version, move: m });
      if (!res.ok) {
        busyRef.current = false;
        setError(res.error);
        if (/out of date|Start the round|Reload/.test(res.error)) void open();
        return;
      }
      const data = res.data as { frames: DraftState[]; version: number; log?: GauntletRoundLog };
      for (let i = 0; i < data.frames.length; i++) {
        const frame = data.frames[i];
        setPlaying({ round: playing.round, draft: frame, version: data.version });
        if (frame.phase === "revealing" && frame.reveal) {
          const sounds = await import("@/lib/sounds").catch(() => null);
          if (frame.reveal.winner === "user") sounds?.playBidWin();
          else if (frame.reveal.winner === "cpu") sounds?.playBidLoss();
        }
        if (i < data.frames.length - 1) await sleep(frameDelay(frame));
      }
      busyRef.current = false;
      if (data.log) {
        setFinished({ round: playing.round, draft: data.frames[data.frames.length - 1], log: data.log });
        setPlaying(null);
        refresh();
        window.scrollTo(0, 0);
      }
    },
    [match.id, open, playing, refresh]
  );

  if (playing) {
    const tier = eliminationRoundTier(g, playing.round);
    return (
      <DraftBoard
        draft={playing.draft}
        categoryName={<><Icon name="content_cut" /> The Cut · Round {playing.round}</>}
        opponent={`${tier.name} CPU`}
        onBid={(amount) => void move({ bid: amount })}
        onPass={() => void move({ pass: true })}
        onPlace={(slot) => void move({ slot })}
        origin={backTargetOf(match)}
        top={
          <div className="flex flex-col gap-2">
            <RoundBanner g={g} round={playing.round} />
            {error && <p className="text-center text-xs text-red-400">{error}</p>}
          </div>
        }
      />
    );
  }

  if (finished) {
    return <RoundLockedIn g={g} match={match} finished={finished} onStandings={() => setFinished(null)} />;
  }

  return (
    <Hub
      match={match}
      g={g}
      me={me}
      members={members}
      userId={userId}
      busy={busy}
      error={error}
      onPlay={() => void open()}
      onExpire={() => void groupAction({ op: "gauntlet_close", id: match.id }).then(refresh)}
    />
  );
}

function RoundBanner({ g, round }: { g: G; round: number }) {
  const tier = eliminationRoundTier(g, round);
  const left = aliveEntries(g).length;
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold" style={{ color: tier.color }}>
          <EmojiIcon emoji={tier.emoji} /> Round {round} · {tier.name} CPU
        </span>
        <PoolLabel id={g.rounds[round - 1]?.category ?? g.rounds[0].category} className="text-xs text-neutral-500" />
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-neutral-500">
        {left} GMs left. Everyone drafts this same pool against this same CPU; the lowest team score is cut.
        Tied for last, more money left survives.
      </p>
    </div>
  );
}

function RoundLockedIn({
  g,
  match,
  finished,
  onStandings,
}: {
  g: G;
  match: GroupMatchRow;
  finished: { round: number; draft: DraftState; log: GauntletRoundLog };
  onStandings: () => void;
}) {
  const { draft, log, round } = finished;
  const waiting = aliveEntries(g).filter((p) => !p.log.some((l) => l.round === round)).length;
  const closed = g.elimination.results.some((r) => r.round === round);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col gap-5 px-4 py-10">
        <RoundBanner g={g} round={round} />
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 px-5 py-4 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Round {round} locked in</p>
          <div className="mt-2 flex items-end justify-center gap-8">
            <div>
              <p className="font-mono text-4xl font-extrabold tabular-nums text-white">{(log.score ?? 0).toFixed(1)}</p>
              <p className="text-[11px] uppercase tracking-wider text-neutral-500">Team score</p>
            </div>
            <div>
              <p className="font-mono text-4xl font-extrabold tabular-nums text-neutral-300">{money(log.moneyLeft)}</p>
              <p className="text-[11px] uppercase tracking-wider text-neutral-500">Money left</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-neutral-400">
            {closed || match.status === "done"
              ? "The round is closed. See who was cut in the standings."
              : waiting > 0
                ? `Waiting on ${waiting} more GM${waiting === 1 ? "" : "s"}. The lowest score is cut when everyone's in.`
                : "Everyone's in. Closing the round…"}
          </p>
        </div>
        <section>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-neutral-500">Your team</p>
          <div className="flex flex-col gap-1">
            {draft.userRoster.map((e, i) => (e ? <PlayerCard key={i} player={e.player} showRating yourBid={e.paid} slotIndex={i} size="row" /> : null))}
          </div>
        </section>
        <div className="flex justify-center">
          <ResultButton onClick={onStandings}>Standings</ResultButton>
        </div>
      </main>
    </>
  );
}

function Hub({
  match,
  g,
  me,
  members,
  userId,
  busy,
  error,
  onPlay,
  onExpire,
}: {
  match: GroupMatchRow;
  g: G;
  me: GauntletEntry | null;
  members: GroupMemberRow[];
  userId: string;
  busy: boolean;
  error: string | null;
  onPlay: () => void;
  onExpire: () => void;
}) {
  const done = match.status === "done";
  const el = g.elimination;
  const standings = eliminationStandings(g.players, g.elimination.results.length);
  const mine = standings.find((s) => s.userId === userId);
  const toPlay = me ? roundToPlay(g, me) : null;
  const winner = standings.find((s) => s.status === "cleared");
  const left = aliveEntries(g);
  const [detail, setDetail] = useState<{ userId: string; round: number } | null>(null);
  const change = (id: string) => members.find((m) => m.user_id === id)?.rating_change ?? null;
  const myMember = members.find((m) => m.user_id === userId);
  const myRating = done && myMember?.rating_change != null ? { change: myMember.rating_change, after: myMember.rating_after } : null;
  const rounds = done ? el.results.length : el.round;
  const roundOver = (round: number) => done || el.results.some((r) => r.round === round);
  // A round's teams open up once you've played it yourself, or once it's closed.
  const canSee = (id: string, round: number) =>
    userId !== "spectator" && (roundOver(round) || id === userId || Boolean(me?.log.some((l) => l.round === round && !l.forfeit)));
  const lastResult = el.results.at(-1);
  const nameOf = (id: string) => (id === userId ? "You" : g.players.find((p) => p.userId === id)?.name ?? "A GM");

  let heading: string;
  if (toPlay !== null) heading = `Round ${toPlay}: ${eliminationRoundTier(g, toPlay).name} CPU`;
  else if (me?.status === "out") heading = `You were cut · ${ordinal(mine?.place ?? 0)}`;
  else if (me) heading = `Round ${el.round} locked in`;
  else heading = `Round ${el.round} · ${left.length} GMs left`;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col gap-5 px-4 py-10">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-teal-400">
            <Icon name="content_cut" /> The Cut &middot; {g.players.length} GMs &middot;{" "}
            {el.randomPools ? "a new pool each round" : <PoolLabel id={g.rounds[0].category} />}
          </p>
          {done ? (
            <div className="mx-auto mt-3 max-w-md rounded-2xl border-2 border-teal-500/60 bg-teal-500/10 px-6 py-5">
              <p className="text-xs uppercase tracking-widest text-neutral-400">Last one standing</p>
              <p className="mt-1 text-3xl font-extrabold text-teal-300">{winner ? (winner.userId === userId ? "You!" : winner.name) : "Nobody"}</p>
              <p className="mt-1 text-sm text-neutral-400">
                {el.results.length} round{el.results.length === 1 ? "" : "s"}
                {mine && winner?.userId !== userId && ` · you finished ${ordinal(mine.place)}`}
              </p>
              {myRating && <RatingLine label="The Cut rating" change={myRating.change} after={myRating.after} />}
            </div>
          ) : (
            <>
              <h1 className="mt-1 text-2xl font-extrabold text-white">{heading}</h1>
              <p className="mt-1 text-sm text-neutral-400">
                {left.length} GMs left
                {lastResult && (
                  <>
                    {" · "}
                    {lastResult.tie
                      ? `nobody was cut in round ${lastResult.round} (dead even for last)`
                      : `${lastResult.out.map(nameOf).join(", ")} ${lastResult.out.length === 1 && lastResult.out[0] !== userId ? "was" : "were"} cut in round ${lastResult.round}${lastResult.forfeit ? " (out of time)" : ""}`}
                  </>
                )}
              </p>
            </>
          )}
        </div>

        {!done && g.deadline && (
          <div className="-mt-2 flex justify-center">
            <LiveClock key={g.deadline} small label={`Round ${el.round} closes in`} warnAt={3600} deadline={g.deadline} onExpire={onExpire} />
          </div>
        )}

        {!done && toPlay !== null && (
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={onPlay}
              disabled={busy}
              className="rounded-xl bg-teal-500 px-6 py-3 text-sm font-bold text-black transition hover:bg-teal-400 disabled:opacity-50"
            >
              {busy ? "Loading…" : me?.inRound === toPlay ? `Resume round ${toPlay}` : `Play round ${toPlay}`}
            </button>
            <p className="text-center text-[11px] text-neutral-500">
              <PoolLabel id={g.rounds[toPlay - 1].category} /> · one shot · lowest team score is cut
            </p>
          </div>
        )}
        {error && <p className="text-center text-sm text-red-400">{error}</p>}

        <section>
          <h2 className="mb-2 text-center text-sm font-bold uppercase tracking-widest text-teal-400">Standings</h2>
          <ol className="flex flex-col gap-1.5">
            <li className="flex items-center gap-2 px-3 text-[9px] font-bold uppercase tracking-wider text-neutral-600">
              <span className="w-8 shrink-0">Place</span>
              <span className="flex-1">GM</span>
              <span className="shrink-0">Status</span>
              {done && <span className="w-10 shrink-0 text-right">Rating</span>}
            </li>
            {standings.map((s) => {
              const delta = done && !s.cpu ? change(s.userId) : null;
              const stillIn = s.status === "playing";
              return (
                <li
                  key={s.userId}
                  className={`rounded-xl border px-3 py-2.5 ${s.userId === userId ? "border-teal-500/50 bg-teal-500/5" : "border-neutral-800 bg-neutral-900/40"} ${s.status === "out" ? "opacity-70" : ""}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-8 shrink-0 font-mono text-xs font-bold text-neutral-500">{stillIn ? "—" : ordinal(s.place)}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                      {s.userId === userId ? "You" : s.name}
                      {s.cpu && <span className="ml-1.5 text-[10px] font-bold uppercase text-neutral-500">cpu</span>}
                    </span>
                    <span className="shrink-0 text-[11px] text-neutral-400">{statusLine(g, s)}</span>
                    {done && (
                      <span className={`w-10 shrink-0 text-right font-mono text-[11px] font-bold ${delta === null ? "" : delta >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                        {delta === null ? "" : `${delta >= 0 ? "+" : ""}${delta}`}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex gap-1 pl-10">
                    {Array.from({ length: rounds }, (_, i) => {
                      const round = i + 1;
                      const l = s.log.find((x) => x.round === round);
                      const live = !l && stillIn && round === el.round && !done;
                      const visible = l && !l.forfeit && canSee(s.userId, round);
                      const wentOut = s.outRound === round;
                      return (
                        <button
                          key={round}
                          disabled={!visible}
                          onClick={() => setDetail(detail?.userId === s.userId && detail.round === round ? null : { userId: s.userId, round })}
                          title={`Round ${round} · ${eliminationRoundTier(g, round).name} CPU`}
                          className={`flex h-6 min-w-0 flex-1 items-center justify-center rounded font-mono text-[10px] font-bold tabular-nums ${
                            l
                              ? wentOut
                                ? "bg-red-500/20 text-red-300"
                                : roundOver(round)
                                  ? "bg-green-500/20 text-green-300"
                                  : "bg-neutral-700/50 text-neutral-200"
                              : live
                                ? "animate-pulse bg-amber-500/20 text-amber-300"
                                : "bg-neutral-800/60 text-neutral-700"
                          } ${visible ? "ring-1 ring-transparent hover:ring-neutral-500" : ""} ${
                            detail?.userId === s.userId && detail.round === round ? "ring-neutral-300" : ""
                          }`}
                        >
                          {l ? (l.forfeit ? "—" : visible ? (l.score ?? 0).toFixed(1) : "✓") : live ? "…" : ""}
                        </button>
                      );
                    })}
                  </div>
                  {detail?.userId === s.userId && <RoundDetail matchId={match.id} g={g} userId={s.userId} round={detail.round} log={s.log.find((x) => x.round === detail.round)} />}
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-center text-[11px] leading-relaxed text-neutral-600">
            Each round the lowest team score is cut. Tied for last, more money left survives; still dead even, nobody goes
            out. Miss a round&rsquo;s deadline and you&rsquo;re out. The CPU gets tougher as the field shrinks. Tap a
            score to see that team.
            {done ? "" : " Ratings move only between the people here, by where you finish."}
          </p>
        </section>

        <BackButton to={backTargetOf(match)} className="mx-auto" />
      </main>
    </>
  );
}

function statusLine(g: G, e: GauntletEntry): string {
  if (e.status === "cleared") return "Last one standing";
  if (e.status === "out") {
    const l = e.log.find((x) => x.round === e.outRound);
    return l?.forfeit ? `Out of time in R${e.outRound}` : `Cut in R${e.outRound}`;
  }
  const r = g.elimination.round;
  if (e.log.some((l) => l.round === r)) return `Locked in R${r}`;
  return e.inRound === r ? `Playing R${r}` : "Still in";
}

function RoundDetail({ matchId, g, userId, round, log }: { matchId: string; g: G; userId: string; round: number; log?: GauntletRoundLog }) {
  const [data, setData] = useState<{ draft: DraftState } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    void groupAction({ op: "gauntlet_round", id: matchId, userId, round }).then((res) => {
      if (cancelled) return;
      if (res.ok) setData(res.data as unknown as { draft: DraftState });
      else setError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, [matchId, userId, round]);

  if (error) return <p className="mt-2 text-center text-xs text-red-400">{error}</p>;
  if (!data) return <p className="mt-2 text-center text-xs text-neutral-500">Loading round {round}…</p>;
  const { draft } = data;
  const tier = eliminationRoundTier(g, round);
  const side = (label: string, roster: DraftState["userRoster"], strength: number) => (
    <div className="min-w-0">
      <p className="mb-1 truncate text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
        {label} <span className="text-neutral-600">· {strength.toFixed(1)}</span>
      </p>
      <div className="flex flex-col gap-1">
        {roster.map((e, i) => (e ? <PlayerCard key={i} player={e.player} showRating yourBid={e.paid} slotIndex={i} size="row" /> : null))}
      </div>
    </div>
  );
  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-neutral-800 pt-3">
      <p className="text-center text-xs text-neutral-400">
        Round {round} · <PoolLabel id={draft.category} /> · vs {tier.name} CPU · score{" "}
        <span className="font-bold text-white">{(log?.score ?? 0).toFixed(1)}</span> · {money(log?.moneyLeft)} left
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {side("Team", draft.userRoster, gauntletStrength(draft.userRoster, draft.category))}
        {side(`${tier.name} CPU`, draft.cpuRoster, gauntletStrength(draft.cpuRoster, draft.category))}
      </div>
    </div>
  );
}
