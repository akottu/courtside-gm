"use client";

import Title from "@/components/kit/Title";
import Eyebrow from "@/components/kit/Eyebrow";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon, { EmojiIcon, IconText } from "@/components/ui/Icon";
import RatingLine from "@/components/results/RatingLine";
import { useCallback, useEffect, useRef, useState } from "react";
import BackButton, { backTargetOf } from "@/components/play/BackButton";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultButton } from "@/components/draft/ModeResults";
import LiveClock from "@/components/play/LiveClock";
import PlayerCard from "@/components/draft/PlayerCard";
import SiteHeader from "@/components/site/SiteHeader";
import { announcePlayed } from "@/hooks/AchievementsContext";
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import type { DraftState } from "@/domain/draft/draft";
import { groupAction, type GroupMatchRow, type GroupMemberRow } from "@/hooks/groupClient";
import {
  GAUNTLET_ROUNDS,
  gauntletStandings,
  gauntletStrength,
  nextRound,
  roundsCleared,
  tierOf,
  type GauntletEntry,
  type GauntletMove,
  type GauntletRoundLog,
  type GauntletState,
} from "@/domain/pvp/groupGauntlet";
import { poolName } from "@/domain/players/pools";
import type { SeriesResult } from "@/domain/simulation/simulation";

// Same pacing as the single-player screens (src/hooks/useModeDraft).
const REVEAL_MS = 1700;
const COIN_FLIP_MS = 3200;
const FREE_AWARD_MS = 1600;
const AUTO_BID_MS = 500;

const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function frameDelay(s: DraftState): number {
  if (s.phase === "revealing") return s.reveal?.coinFlip ? COIN_FLIP_MS : REVEAL_MS;
  if (s.phase === "auto-awarding") return FREE_AWARD_MS;
  return AUTO_BID_MS;
}

interface Finished {
  round: number;
  draft: DraftState;
  series: SeriesResult;
  log: GauntletRoundLog;
}

/**
 * A Group Gauntlet once it's started: the standings, your next round, and
 * the round itself. Every bid goes to the server (src/server/groupGauntletServer),
 * which sends back the draft up to your next decision; the reveals play back
 * here at the usual pace.
 */
export default function GroupGauntletLegacy({
  match,
  members,
  userId,
  refresh,
}: {
  match: GroupMatchRow;
  members: GroupMemberRow[];
  userId: string;
  refresh: () => void;
}) {
  const g = match.gauntlet!;
  const me = g.players.find((p) => p.userId === userId) ?? null;
  const [playing, setPlaying] = useState<{ round: number; draft: DraftState; version: number } | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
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
      const res = await groupAction({
        op: "gauntlet_move",
        id: match.id,
        round: playing.round,
        version: playing.version,
        move: m,
      });
      if (!res.ok) {
        busyRef.current = false;
        setError(res.error);
        // Out of sync (another tab, a double tap): pick the draft back up from the server.
        if (/out of date|Start the round|Reload/.test(res.error)) void open();
        return;
      }
      const data = res.data as { frames: DraftState[]; version: number; series?: SeriesResult; log?: GauntletRoundLog };
      for (let i = 0; i < data.frames.length; i++) {
        const frame = data.frames[i];
        setPlaying({ round: playing.round, draft: frame, version: data.version });
        if (frame.phase === "revealing" && frame.reveal) {
          const sounds = await import("@/components/ui/sounds").catch(() => null);
          if (frame.reveal.winner === "user") sounds?.playBidWin();
          else if (frame.reveal.winner === "cpu") sounds?.playBidLoss();
        }
        if (i < data.frames.length - 1) await sleep(frameDelay(frame));
      }
      busyRef.current = false;
      if (data.series && data.log) {
        const last = data.frames[data.frames.length - 1];
        setFinished({ round: playing.round, draft: last, series: data.series, log: data.log });
        setPlaying(null);
        refresh();
        window.scrollTo(0, 0);
      }
    },
    [match.id, open, playing, refresh],
  );

  if (playing) {
    const spec = g.rounds[playing.round - 1];
    return (
      <DraftBoard
        draft={playing.draft}
        categoryName={`🔥 Gauntlet · Round ${playing.round}`}
        modeId="group-gauntlet"
        opponent={`${tierOf(playing.round).name} CPU`}
        onBid={(amount) => void move({ bid: amount })}
        onPass={() => void move({ pass: true })}
        onPlace={(slot) => void move({ slot })}
        origin={backTargetOf(match)}
        top={
          <div className="flex flex-col gap-2">
            <RoundBanner round={playing.round} category={spec.category} />
            {error && <p className="text-center text-xs text-red-400">{error}</p>}
          </div>
        }
      />
    );
  }

  if (finished) {
    const { draft, series, log, round } = finished;
    const tier = tierOf(round);
    const won = log.won;
    const entry = g.players.find((p) => p.userId === userId);
    const more = won && round < GAUNTLET_ROUNDS && match.status === "active";
    return (
      <ModeResults
        key={round}
        draft={draft}
        series={series}
        userStrength={gauntletStrength(draft.userRoster, draft.category)}
        cpuStrength={gauntletStrength(draft.cpuRoster, draft.category)}
        recapSeries={series}
        opponent={`${tier.name} CPU`}
        resultText={
          won
            ? round === GAUNTLET_ROUNDS
              ? `GAUNTLET CLEARED · ${series.userWins}-${series.cpuWins}!`
              : `ROUND ${round} CLEARED · ${series.userWins}-${series.cpuWins}!`
            : `OUT IN ROUND ${round} · ${series.userWins}-${series.cpuWins}`
        }
        status={
          <div className="flex flex-col gap-3">
            <RoundBanner round={round} category={draft.category} />
            <div
              className={`rounded-2xl border px-5 py-3 text-center ${won ? "border-green-500/40 bg-green-500/5" : "border-red-500/40 bg-red-500/5"}`}
            >
              <p className={`text-xs font-bold uppercase tracking-widest ${won ? "text-green-400" : "text-red-400"}`}>
                {won
                  ? round === GAUNTLET_ROUNDS
                    ? "All seven rounds cleared"
                    : `${tier.name} round cleared`
                  : "Your run is over"}
              </p>
              <p className="mt-1 text-sm text-neutral-300">
                {won && round < GAUNTLET_ROUNDS
                  ? `Next: Round ${round + 1} · ${tierOf(round + 1).name} CPU`
                  : `${roundsCleared(entry ?? { log: [] })} of ${GAUNTLET_ROUNDS} rounds cleared · standings update as everyone finishes`}
              </p>
            </div>
          </div>
        }
        actions={
          <>
            {more && (
              <ResultButton onClick={() => void open()}>
                <IconText text={busy ? "Loading…" : `Round ${round + 1} →`} />
              </ResultButton>
            )}
            <ResultButton variant={more ? "quiet" : undefined} onClick={() => setFinished(null)}>
              Standings
            </ResultButton>
          </>
        }
      />
    );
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

function RoundBanner({ round, category }: { round: number; category: string }) {
  const tier = tierOf(round);
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-bold" style={{ color: tier.color }}>
          <EmojiIcon emoji={tier.emoji} /> Round {round} of {GAUNTLET_ROUNDS} · {tier.name}
        </span>
        <PoolLabel id={category} className="text-xs text-neutral-500" />
      </div>
      <Pips cleared={round - 1} current={round} />
      <p className="mt-1.5 text-center text-2xs text-neutral-500">
        Same pool and same {DIFFICULTY_LABELS[tier.difficulty] ?? tier.name} CPU for everyone in the group
      </p>
    </div>
  );
}

function Pips({ cleared, current }: { cleared: number; current: number }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: GAUNTLET_ROUNDS }, (_, i) => (
        <div
          key={i}
          className={`h-1.5 flex-1 rounded-full ${i + 1 === current ? "bg-lime-400" : i < cleared ? "bg-green-500/60" : "bg-neutral-800"}`}
        />
      ))}
    </div>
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
  g: GauntletState;
  me: GauntletEntry | null;
  members: GroupMemberRow[];
  userId: string;
  busy: boolean;
  error: string | null;
  onPlay: () => void;
  onExpire: () => void;
}) {
  const done = match.status === "done";
  const standings = gauntletStandings(g.players);
  const mine = standings.find((s) => s.userId === userId);
  const next = me ? nextRound(me) : null;
  const winner = standings[0];
  const [detail, setDetail] = useState<{ userId: string; round: number } | null>(null);
  const change = (id: string) => members.find((m) => m.user_id === id)?.rating_change ?? null;
  const myMember = members.find((m) => m.user_id === userId);
  const myRating =
    done && myMember?.rating_change != null ? { change: myMember.rating_change, after: myMember.rating_after } : null;
  // You can open a round once you've played it yourself, or anything once it's over.
  const canSee = (id: string, round: number) =>
    userId !== "spectator" && (done || id === userId || Boolean(me?.log.some((l) => l.round === round && !l.forfeit)));

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col gap-5 px-4 py-10">
        <div className="text-center">
          <Eyebrow className="text-lime-400">
            <Icon name="content_cut" /> The Cut &middot; {g.players.length} GMs &middot;{" "}
            {new Set(g.rounds.map((r) => r.category)).size > 1 ? (
              "a new pool each round"
            ) : (
              <PoolLabel id={g.rounds[0].category} />
            )}
          </Eyebrow>
          {done ? (
            <div className="mx-auto mt-3 max-w-md rounded-2xl border-2 border-lime-400/60 bg-lime-400/10 px-6 py-5">
              <Eyebrow className="text-neutral-400">Last one standing</Eyebrow>
              <p className="mt-1 text-3xl font-title font-extrabold text-lime-300">
                {winner?.userId === userId ? "You!" : winner?.name}
              </p>
              <p className="mt-1 text-sm text-neutral-400">
                {winner && `${roundsCleared(winner)} of ${GAUNTLET_ROUNDS} rounds`}
                {mine && winner?.userId !== userId && ` · you finished ${ordinal(mine.place)}`}
              </p>
              {myRating && <RatingLine label="Gauntlet rating" change={myRating.change} after={myRating.after} />}
            </div>
          ) : (
            <Title size="message" className="mt-1 text-white">
              {next !== null
                ? `Round ${next}: ${tierOf(next).name} CPU`
                : me
                  ? "Your run is in"
                  : "Gauntlet in progress"}
            </Title>
          )}
        </div>

        {!done && g.deadline && (
          <div className="-mt-2 flex justify-center">
            <LiveClock
              key={g.deadline}
              small
              label="Runs close in"
              warnAt={3600}
              deadline={g.deadline}
              onExpire={onExpire}
            />
          </div>
        )}

        {!done && me && next !== null && (
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={onPlay}
              disabled={busy}
              className="rounded-xl bg-lime-400 px-6 py-3 text-sm font-bold text-neutral-950 transition hover:bg-lime-300 disabled:opacity-50"
            >
              {busy ? "Loading…" : me.inRound === next ? `Resume round ${next}` : `Play round ${next}`}
            </button>
            <p className="text-center text-2xs text-neutral-500">
              <PoolLabel id={g.rounds[next - 1].category} /> · one shot per round · out at your first series lost
            </p>
          </div>
        )}
        {error && <p className="text-center text-sm text-lime-400">{error}</p>}

        <section>
          <Eyebrow as="h2" size="lg" className="mb-2 text-center text-red-400">
            Standings
          </Eyebrow>
          <ol className="flex flex-col gap-1.5">
            <li className="flex items-center gap-2 px-3 text-4xs font-bold uppercase tracking-wider text-neutral-600">
              <span className="w-8 shrink-0">Place</span>
              <span className="flex-1">GM</span>
              <span className="shrink-0">Run</span>
              {done && <span className="w-10 shrink-0 text-right">Rating</span>}
            </li>
            {standings.map((s) => {
              const delta = done && !s.cpu ? change(s.userId) : null;
              return (
                <li
                  key={s.userId}
                  className={`rounded-xl border px-3 py-2.5 ${s.userId === userId ? "border-red-500/50 bg-red-500/5" : "border-neutral-800 bg-neutral-900/40"}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-8 shrink-0 font-num text-xs font-bold text-neutral-500">{ordinal(s.place)}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                      {s.userId === userId ? "You" : s.name}
                      {s.cpu && (
                        <Eyebrow as="span" size="xs" className="ml-1.5 text-neutral-500">
                          cpu
                        </Eyebrow>
                      )}
                    </span>
                    <span className="shrink-0 text-2xs text-neutral-400">{statusLine(s)}</span>
                    {done && (
                      <span
                        className={`w-10 shrink-0 text-right font-num text-2xs font-bold ${delta === null ? "" : delta >= 0 ? "text-emerald-400" : "text-red-400"}`}
                      >
                        {delta === null ? "" : `${delta >= 0 ? "+" : ""}${delta}`}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex gap-1 pl-10">
                    {Array.from({ length: GAUNTLET_ROUNDS }, (_, i) => {
                      const round = i + 1;
                      const l = s.log.find((x) => x.round === round);
                      const live = !l && s.inRound === round && s.status === "playing";
                      const open = l && !l.forfeit && canSee(s.userId, round);
                      return (
                        <button
                          key={round}
                          disabled={!open}
                          onClick={() =>
                            setDetail(
                              detail?.userId === s.userId && detail.round === round
                                ? null
                                : { userId: s.userId, round },
                            )
                          }
                          title={`Round ${round} · ${tierOf(round).name}`}
                          className={`flex h-6 min-w-0 flex-1 items-center justify-center rounded text-3xs font-bold ${
                            l
                              ? l.won
                                ? "bg-green-500/20 text-green-300"
                                : "bg-red-500/20 text-red-300"
                              : live
                                ? "animate-pulse bg-brand-500/20 text-brand-300"
                                : "bg-neutral-800/60 text-neutral-700"
                          } ${open ? "ring-1 ring-transparent hover:ring-neutral-500" : ""} ${
                            detail?.userId === s.userId && detail.round === round ? "ring-neutral-300" : ""
                          }`}
                        >
                          {l ? (l.forfeit ? "—" : `${l.userWins}-${l.cpuWins}`) : live ? "…" : round}
                        </button>
                      );
                    })}
                  </div>
                  {detail?.userId === s.userId && (
                    <RoundDetail matchId={match.id} userId={s.userId} round={detail.round} />
                  )}
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-center text-2xs leading-relaxed text-neutral-600">
            More rounds cleared ranks higher. Out in the same round: more games won in that series, then the bigger team
            edge over the CPU. Tap a round you&rsquo;ve played to see anyone&rsquo;s team in it.
            {done ? "" : " Ratings move only between the people here, by where you finish."}
          </p>
        </section>

        <BackButton to={backTargetOf(match)} className="mx-auto" />
      </main>
    </>
  );
}

function statusLine(e: GauntletEntry): string {
  const cleared = roundsCleared(e);
  if (e.status === "cleared") return "Cleared all 7";
  if (e.status === "out") {
    const out = e.log.find((l) => !l.won);
    return out?.forfeit ? `Ran out of time in R${out.round}` : `Out in R${out?.round ?? cleared + 1}`;
  }
  return e.inRound ? `Playing R${e.inRound}` : cleared ? `${cleared} cleared` : "Not started";
}

function RoundDetail({ matchId, userId, round }: { matchId: string; userId: string; round: number }) {
  const [data, setData] = useState<{ draft: DraftState; series: SeriesResult } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    void groupAction({ op: "gauntlet_round", id: matchId, userId, round }).then((res) => {
      if (cancelled) return;
      if (res.ok) setData(res.data as unknown as { draft: DraftState; series: SeriesResult });
      else setError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, [matchId, userId, round]);

  if (error) return <p className="mt-2 text-center text-xs text-red-400">{error}</p>;
  if (!data) return <p className="mt-2 text-center text-xs text-neutral-500">Loading round {round}…</p>;
  const { draft, series } = data;
  const tier = tierOf(round);
  const side = (label: string, roster: DraftState["userRoster"], strength: number) => (
    <div className="min-w-0">
      <Eyebrow size="sm" className="mb-1 truncate text-neutral-400">
        {label} <span className="text-neutral-600">· {strength.toFixed(1)}</span>
      </Eyebrow>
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
        Round {round} · {poolName(draft.category)} · vs {tier.name} CPU ·{" "}
        <span className={series.winner === "user" ? "font-bold text-green-400" : "font-bold text-red-400"}>
          {series.userWins}-{series.cpuWins}
        </span>
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {side("Team", draft.userRoster, gauntletStrength(draft.userRoster, draft.category))}
        {side(`${tier.name} CPU`, draft.cpuRoster, gauntletStrength(draft.cpuRoster, draft.category))}
      </div>
      <p className="text-center font-num text-3xs text-neutral-500">
        {series.games.map((gm) => `${gm.userScore}-${gm.cpuScore}`).join(" · ")}
      </p>
    </div>
  );
}
