"use client";

import GroupInfoButtons from "./GroupInfoButtons";
import { useCallback, useEffect, useRef, useState } from "react";
import { takeGoParam } from "@/hooks/takeGoParam";
import Icon from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import RatingLine from "@/components/results/RatingLine";
import Coins from "@/components/ui/Coins";
import PrizeLine from "@/components/progression/PrizeLine";
import { CUT_PRIZES, cutCoins } from "@/domain/progression/coins";
import { backTargetOf, NEW_GAME_VS } from "@/components/play/BackButton";
import { ResultActions } from "@/components/draft/ModeResults";
import { btnTeal, card, PageHeader, PageMain, SectionLabel } from "@/components/ui";
import DraftBoard from "@/components/draft/DraftBoard";
import LiveClock from "@/components/play/LiveClock";
import PlayerCard from "@/components/draft/PlayerCard";
import SiteHeader from "@/components/site/SiteHeader";
import GroupGauntletLegacy from "./GroupGauntletLegacy";
import { announcePlayed } from "@/hooks/AchievementsContext";
import { trackDraftFinished } from "@/data/track";
import type { DraftState } from "@/domain/draft/draft";
import { groupAction, useGroupRerun, vsCpusAction, type GroupMatchRow, type GroupMemberRow } from "@/hooks/groupClient";
import { isCpuSeatId } from "@/domain/cpu/cpu";
import {
  aliveEntries,
  cutRoundsSurvived,
  eliminationRoundTier,
  eliminationStandings,
  GAUNTLET_TIERS,
  gauntletMoveSeeded,
  gauntletStrength,
  isElimination,
  roundToPlay,
  type EliminationInfo,
  type GauntletEntry,
  type GauntletMove,
  type GauntletRoundLog,
  type GauntletState,
} from "@/domain/pvp/groupGauntlet";
import { FRIEND_HREF, ONLINE_HREF } from "@/domain/modes/catalog";

// Same pacing as the single-player screens (src/hooks/useModeDraft).
const REVEAL_MS = 1700;
const COIN_FLIP_MS = 3200;
const FREE_AWARD_MS = 1600;
const AUTO_BID_MS = 500;

const BACK = {
  online: { href: ONLINE_HREF, label: "Online" },
  custom: { href: FRIEND_HREF, label: "New game" },
  home: { href: "/", label: "Home" },
} as const;

const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const money = (n: number | undefined) => `$${n ?? 0}`;

function frameDelay(s: DraftState): number {
  if (s.phase === "revealing") return s.reveal?.coinFlip ? COIN_FLIP_MS : REVEAL_MS;
  if (s.phase === "auto-awarding") return FREE_AWARD_MS;
  return AUTO_BID_MS;
}

type Props = { match: GroupMatchRow; members: GroupMemberRow[]; userId: string; refresh: () => void };
type ActionResult = Awaited<ReturnType<typeof groupAction>>;
/** An open round. `seed` only in The Cut against CPUs: the browser plays moves itself (the server checks behind). */
type Playing = { round: number; draft: DraftState; version: number; seed?: string };

/** Group Gauntlet: the elimination format, or the old ladder for groups started before it. */
export default function GroupGauntlet(props: Props) {
  if (!isElimination(props.match.gauntlet)) return <GroupGauntletLegacy {...props} />;
  return <EliminationGauntlet {...props} />;
}

type G = GauntletState & { elimination: EliminationInfo };

/**
 * The Cut (stored as the "gauntlet" group mode): last GM standing. Each round everyone still in drafts the same pool against
 * the same CPU; the lowest team score is cut. Every bid goes to the server
 * (src/server/groupGauntletServer), which sends back the draft up to your next
 * decision; the reveals play back here at the usual pace.
 */
function EliminationGauntlet({ match, members, userId, refresh }: Props) {
  const g = match.gauntlet as G;
  const me = g.players.find((p) => p.userId === userId) ?? null;
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [finished, setFinished] = useState<{ round: number; draft: DraftState; log: GauntletRoundLog } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  // Against CPUs the board moves at once and each move goes to the server behind it, one at a time.
  const sendQueue = useRef<Promise<ActionResult | null>>(Promise.resolve(null));

  useEffect(() => {
    if (match.status === "done") announcePlayed();
  }, [match.status]);

  const open = useCallback(async () => {
    setError(null);
    setBusy(true);
    sendQueue.current = Promise.resolve(null);
    const res = await groupAction({ op: "gauntlet_play", id: match.id });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      refresh();
      return;
    }
    setFinished(null);
    setPlaying(res.data as unknown as Playing);
    window.scrollTo(0, 0);
  }, [match.id, refresh]);

  // Opened from New game's Play: straight into round 1, not the standings first.
  useEffect(() => {
    if (match.status === "active" && takeGoParam()) void open();
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const move = useCallback(
    async (m: GauntletMove) => {
      if (!playing || busyRef.current) return;
      busyRef.current = true;
      setError(null);
      const send = (version: number) =>
        groupAction({ op: "gauntlet_move", id: match.id, round: playing.round, version, move: m });
      const failed = (error: string) => {
        busyRef.current = false;
        setError(error);
        if (/out of date|Start the round|Reload/.test(error)) void open();
      };

      let data: { frames: DraftState[]; version: number; log?: GauntletRoundLog };
      let pending: Promise<ActionResult | null> | null = null;
      if (playing.seed) {
        // The same move, under the same seed, as the server will play it: the board doesn't wait.
        let frames: DraftState[];
        try {
          frames = gauntletMoveSeeded(playing.seed, playing.draft, m);
        } catch (err) {
          failed(err instanceof Error ? err.message : String(err));
          return;
        }
        const version = playing.version;
        pending = sendQueue.current.then((prev) => (prev && !prev.ok ? prev : send(version)));
        sendQueue.current = pending;
        data = { frames, version: version + 1 };
        if (frames[frames.length - 1].phase !== "done") {
          // Mid-round: only a failure needs anything (the server's copy is the real one; reload it).
          void pending.then((res) => {
            if (res && !res.ok) failed(res.error);
          });
          pending = null;
        }
      } else {
        const res = await send(playing.version);
        if (!res.ok) return failed(res.error);
        data = res.data as typeof data;
      }
      for (let i = 0; i < data.frames.length; i++) {
        const frame = data.frames[i];
        setPlaying({ ...playing, draft: frame, version: data.version });
        if (frame.phase === "revealing" && frame.reveal) {
          const sounds = await import("@/components/ui/sounds").catch(() => null);
          if (frame.reveal.winner === "user") sounds?.playBidWin();
          else if (frame.reveal.winner === "cpu") sounds?.playBidLoss();
        }
        if (i < data.frames.length - 1) await sleep(frameDelay(frame));
      }
      if (pending) {
        // The round's last move: the server scores it and cuts the field, so this one is waited on.
        const res = await pending;
        if (!res || !res.ok) return failed(res?.error ?? "Couldn't save the round. Reload.");
        data = res.data as typeof data;
      }
      busyRef.current = false;
      if (data.log) {
        setFinished({ round: playing.round, draft: data.frames[data.frames.length - 1], log: data.log });
        setPlaying(null);
        refresh();
        window.scrollTo(0, 0);
      }
    },
    [match.id, open, playing, refresh],
  );

  if (playing) {
    const tier = eliminationRoundTier(g, playing.round);
    return (
      <DraftBoard
        draft={playing.draft}
        categoryName={`The Cut · Round ${playing.round}`}
        modeId="group-gauntlet"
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
    <div className={`${card} flex flex-col gap-2 px-4 py-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="inline-flex items-center gap-2 font-bold text-lime-300">
          <Icon name="content_cut" /> Round {round}
          <span className="font-normal text-neutral-400">· {left} GMs left</span>
        </span>
        <span className="text-neutral-400">
          <span className="font-bold" style={{ color: tier.color }}>
            {tier.name} CPU
          </span>{" "}
          ·{" "}
          <PoolLabel
            id={g.rounds[round - 1]?.category ?? g.rounds[0].category}
            className="inline-flex max-w-[220px] align-bottom"
          />
        </span>
      </div>
      <p className="text-xs leading-snug text-neutral-400">
        Everyone drafts this same pool against this same CPU. Lowest team score is cut; tied for last, more money left
        survives.
      </p>
    </div>
  );
}

/** The CPU tiers, lit up to this round's. */
function TierLadder({ g, round }: { g: G; round: number }) {
  const now = GAUNTLET_TIERS.findIndex((t) => t.name === eliminationRoundTier(g, round).name);
  return (
    <ol aria-label="CPU tiers" className="m-0 mt-2 flex list-none gap-1.5 p-0">
      {GAUNTLET_TIERS.map((t, i) => (
        <li
          key={t.name}
          aria-current={i === now ? "step" : undefined}
          className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
        >
          <span className="h-1.5 w-full rounded-full" style={{ background: i <= now ? t.color : "#262626" }} />
          <span
            className={`truncate text-2xs font-bold ${i === now ? "text-white" : "hidden text-neutral-500 sm:block"}`}
          >
            {t.name === "Hall of Fame" ? "HOF" : t.name}
          </span>
        </li>
      ))}
    </ol>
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
  useEffect(() => {
    trackDraftFinished();
  }, []);
  const waiting = aliveEntries(g).filter((p) => !p.log.some((l) => l.round === round)).length;
  const closed = g.elimination.results.some((r) => r.round === round);
  return (
    <>
      <SiteHeader />
      <PageMain className="max-w-[720px]">
        <GroupInfoButtons className="-mb-3" />
        <RoundBanner g={g} round={round} />
        <section className="rounded-[22px] border border-lime-900 bg-[#110b1a] px-5 py-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-lime-300">Round {round} locked in</p>
          <div className="mt-3 flex items-end justify-center gap-10">
            <div>
              <p className="font-mono text-[40px] font-extrabold leading-none tabular-nums text-white">
                {(log.score ?? 0).toFixed(1)}
              </p>
              <p className="mt-1.5 text-xs font-bold uppercase tracking-[0.14em] text-neutral-400">Team score</p>
            </div>
            <div>
              <p className="font-mono text-[40px] font-extrabold leading-none tabular-nums text-neutral-300">
                {money(log.moneyLeft)}
              </p>
              <p className="mt-1.5 text-xs font-bold uppercase tracking-[0.14em] text-neutral-400">Money left</p>
            </div>
          </div>
          <p className="mt-4 text-[15px] text-neutral-300">
            {closed || match.status === "done"
              ? "The round is closed. See who was cut in the standings."
              : waiting > 0
                ? `Waiting on ${waiting} more GM${waiting === 1 ? "" : "s"}. The lowest score is cut when everyone's in.`
                : "Everyone's in. Closing the round…"}
          </p>
        </section>
        <section aria-labelledby="team-h" className="flex flex-col gap-2">
          <SectionLabel id="team-h">Your team</SectionLabel>
          <div className="flex flex-col gap-1">
            {draft.userRoster.map((e, i) =>
              e ? <PlayerCard key={i} player={e.player} showRating yourBid={e.paid} slotIndex={i} size="row" /> : null,
            )}
          </div>
        </section>
        <button onClick={onStandings} className={`${btnTeal} w-full`}>
          Standings
        </button>
      </PageMain>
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
  // Run it back: you against a field of CPUs starts a new Cut against a fresh field.
  const rerun = useGroupRerun(
    g.players.some((p) => p.userId === userId) && g.players.every((p) => p.userId === userId || isCpuSeatId(p.userId))
      ? vsCpusAction("group-gauntlet")
      : null,
  );
  const myRating =
    done && myMember?.rating_change != null ? { change: myMember.rating_change, after: myMember.rating_after } : null;
  const rounds = done ? el.results.length : el.round;
  const roundOver = (round: number) => done || el.results.some((r) => r.round === round);
  // A round's teams open up once you've played it yourself, or once it's closed.
  const canSee = (id: string, round: number) =>
    userId !== "spectator" &&
    (roundOver(round) || id === userId || Boolean(me?.log.some((l) => l.round === round && !l.forfeit)));
  const lastResult = el.results.at(-1);
  const nameOf = (id: string) => (id === userId ? "You" : (g.players.find((p) => p.userId === id)?.name ?? "A GM"));

  let heading: string;
  if (toPlay !== null) heading = `Round ${toPlay}: ${eliminationRoundTier(g, toPlay).name} CPU`;
  else if (me?.status === "out") heading = `You were cut · ${ordinal(mine?.place ?? 0)}`;
  else if (me) heading = `Round ${el.round} locked in`;
  else heading = `Round ${el.round} · ${left.length} GMs left`;

  const back = BACK[backTargetOf(match)];
  const sub = (
    <>
      {left.length} GM{left.length === 1 ? "" : "s"} left
      {lastResult && (
        <>
          {" · "}
          {lastResult.tie
            ? `nobody was cut in round ${lastResult.round} (dead even for last)`
            : `${lastResult.out.map(nameOf).join(", ")} ${lastResult.out.length === 1 && lastResult.out[0] !== userId ? "was" : "were"} cut in round ${lastResult.round}${lastResult.forfeit ? " (out of time)" : ""}`}
        </>
      )}
    </>
  );
  const waitingOn = aliveEntries(g).filter((p) => !p.log.some((l) => l.round === el.round)).length;

  return (
    <>
      <SiteHeader />
      <PageMain className="max-w-[1040px]">
        <GroupInfoButtons className="-mb-3" />
        {/* Home is the header title; only another way back gets a link. */}
        <PageHeader title={null} back={back.href === "/" ? null : back} />
        <section className="flex flex-wrap items-center gap-6 rounded-[24px] border border-lime-900 bg-[#110b1a] p-6">
          <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-2">
            <p className="inline-flex flex-wrap items-center gap-x-2 text-[13px] font-bold uppercase tracking-[0.14em] text-lime-400">
              <Icon name="content_cut" /> The Cut · {g.players.length} GMs ·{" "}
              {el.randomPools ? (
                "new pool each round"
              ) : (
                <PoolLabel id={g.rounds[0].category} className="inline-flex normal-case tracking-normal" />
              )}
            </p>
            {done ? (
              <>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Last one standing</p>
                <h1 className="text-[34px] font-extrabold tracking-tight text-lime-200 sm:text-[36px]">
                  {winner ? (winner.userId === userId ? "You!" : winner.name) : "Nobody"}
                </h1>
                <p className="text-[15px] text-[#cbd5d5]">
                  {el.results.length} round{el.results.length === 1 ? "" : "s"}
                  {mine && winner?.userId !== userId && ` · you finished ${ordinal(mine.place)}`}
                </p>
                {myRating && <RatingLine label="The Cut rating" change={myRating.change} after={myRating.after} />}
              </>
            ) : (
              <>
                <h1 className="text-[30px] font-extrabold tracking-tight text-white sm:text-[36px]">{heading}</h1>
                <p className="text-[15px] text-[#cbd5d5]">{sub}</p>
                <TierLadder g={g} round={el.round} />
              </>
            )}
          </div>
          {done && (
            <div className="min-w-0 flex-[1_1_280px]">
              <ResultActions
                origin="home"
                mode="group-gauntlet"
                vs={NEW_GAME_VS[backTargetOf(match)]}
                onRunItBack={rerun.run}
                disabled={rerun.busy}
              />
              {rerun.error && <p className="mt-2 text-center text-sm text-red-400">{rerun.error}</p>}
            </div>
          )}
          {!done && (
            <div className="flex min-w-0 flex-[1_1_280px] flex-col items-stretch gap-2.5">
              {g.deadline && (
                <LiveClock
                  key={g.deadline}
                  small
                  label={`Round ${el.round} closes in`}
                  warnAt={3600}
                  deadline={g.deadline}
                  onExpire={onExpire}
                />
              )}
              {toPlay !== null ? (
                <>
                  <button
                    onClick={onPlay}
                    disabled={busy}
                    className="inline-flex min-h-[60px] items-center justify-center gap-2.5 rounded-2xl bg-lime-400 text-xl font-extrabold text-neutral-950 transition hover:bg-lime-300 active:scale-[0.98] disabled:opacity-50"
                  >
                    <Icon name="play_arrow" className="text-2xl" />
                    {busy ? "Loading…" : me?.inRound === toPlay ? `Resume round ${toPlay}` : `Play round ${toPlay}`}
                  </button>
                  <p className="text-center text-[13px] text-[#cbd5d5]">
                    <PoolLabel id={g.rounds[toPlay - 1].category} className="inline-flex max-w-[200px] align-bottom" />{" "}
                    · one shot · lowest team score is cut
                  </p>
                </>
              ) : (
                me?.status === "playing" && (
                  <p className="text-center text-[15px] text-[#cbd5d5]">
                    {waitingOn > 0
                      ? `Waiting on ${waitingOn} more GM${waitingOn === 1 ? "" : "s"}.`
                      : "Everyone's in. Closing the round…"}
                  </p>
                )
              )}
            </div>
          )}
        </section>
        {error && <p className="text-center text-sm text-red-400">{error}</p>}

        <section aria-labelledby="st-h" className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <SectionLabel id="st-h">Standings</SectionLabel>
            <p className="text-[13px] text-neutral-400">Team score each round · tap one to see the team</p>
          </div>
          <PrizeLine prizes={CUT_PRIZES} when={done ? "paid" : "at the end"} note="CPU seats don't collect." />
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {standings.map((s) => {
              const delta = done && !s.cpu ? change(s.userId) : null;
              const stillIn = s.status === "playing";
              const isMe = s.userId === userId;
              return (
                <li
                  key={s.userId}
                  className={`flex flex-col gap-2 rounded-2xl border px-3.5 py-3 ${isMe ? "border-lime-400 bg-[#140f1f]" : "border-neutral-800 bg-surface"} ${s.status === "out" ? "opacity-70" : ""}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-[34px] shrink-0 font-mono text-[13px] font-bold text-neutral-400">
                      {stillIn ? "—" : ordinal(s.place)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-white">
                      {isMe ? "You" : s.name}
                      {s.cpu && <span className="ml-1.5 text-2xs font-bold text-neutral-400">CPU</span>}
                    </span>
                    <span
                      className={`shrink-0 text-[13px] ${s.status === "out" ? "text-red-300" : s.status === "cleared" ? "font-bold text-lime-300" : "text-neutral-300"}`}
                    >
                      {isMe && toPlay !== null && !done ? "Your turn" : statusLine(g, s)}
                    </span>
                    {done && (
                      <span
                        className={`w-10 shrink-0 text-right font-mono text-[13px] font-bold ${delta === null ? "" : delta >= 0 ? "text-emerald-400" : "text-red-400"}`}
                      >
                        {delta === null ? "" : `${delta >= 0 ? "+" : ""}${delta}`}
                      </span>
                    )}
                    {done && !s.cpu && (
                      <Coins
                        amount={cutCoins(cutRoundsSurvived(g, s), s.status === "cleared")}
                        className="text-[13px]"
                      />
                    )}
                  </div>
                  <div aria-label="Team score by round" className="flex gap-1.5 pl-[44px]">
                    {Array.from({ length: rounds }, (_, i) => {
                      const round = i + 1;
                      const l = s.log.find((x) => x.round === round);
                      const live = !l && stillIn && round === el.round && !done;
                      const visible = l && !l.forfeit && canSee(s.userId, round);
                      const wentOut = s.outRound === round;
                      const open = detail?.userId === s.userId && detail.round === round;
                      return (
                        <button
                          key={round}
                          disabled={!visible}
                          aria-pressed={visible ? open : undefined}
                          onClick={() => setDetail(open ? null : { userId: s.userId, round })}
                          title={`Round ${round} · ${eliminationRoundTier(g, round).name} CPU`}
                          className={`flex h-[30px] min-w-0 flex-1 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                            l
                              ? wentOut
                                ? "bg-[#3a1212] text-red-300"
                                : roundOver(round) && !l.forfeit && visible
                                  ? "bg-[#1c1530] text-lime-100"
                                  : "bg-neutral-800 text-neutral-300"
                              : live
                                ? "bg-[#2a2208] text-brand-400"
                                : "bg-[#141414]"
                          } ${visible ? "ring-1 ring-transparent hover:ring-neutral-500" : ""} ${open ? "!ring-neutral-200" : ""}`}
                        >
                          {l ? (
                            l.forfeit ? (
                              "—"
                            ) : visible ? (
                              (l.score ?? 0).toFixed(1)
                            ) : (
                              <Icon name="check" />
                            )
                          ) : live ? (
                            "…"
                          ) : (
                            ""
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {detail?.userId === s.userId && (
                    <RoundDetail
                      matchId={match.id}
                      g={g}
                      userId={s.userId}
                      round={detail.round}
                      log={s.log.find((x) => x.round === detail.round)}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <section className={`${card} grid gap-4 p-[18px] [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]`}>
          <div>
            <SectionLabel as="p">Who&rsquo;s cut</SectionLabel>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-300">
              Lowest team score each round. Tied for last, more money left survives.
            </p>
          </div>
          <div>
            <SectionLabel as="p">Dead even</SectionLabel>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-300">
              Same score and same money: nobody&rsquo;s cut, play the next round. A tie in the final is sudden death.
            </p>
          </div>
          <div>
            <SectionLabel as="p">Out of time</SectionLabel>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-300">
              Not played when the round closes and you&rsquo;re cut. The CPU gets tougher as the field shrinks.
              {done ? "" : " Ratings move only between the people here."}
            </p>
          </div>
        </section>
      </PageMain>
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

function RoundDetail({
  matchId,
  g,
  userId,
  round,
  log,
}: {
  matchId: string;
  g: G;
  userId: string;
  round: number;
  log?: GauntletRoundLog;
}) {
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
      <p className="mb-1 truncate text-2xs font-semibold uppercase tracking-wide text-neutral-400">
        {label} <span className="text-neutral-600">· {strength.toFixed(1)}</span>
      </p>
      <div className="flex flex-col gap-1">
        {roster.map((e, i) =>
          e ? <PlayerCard key={i} player={e.player} showRating yourBid={e.paid} slotIndex={i} size="row" /> : null,
        )}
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
