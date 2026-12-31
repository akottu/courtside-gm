"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { card, PageMain, SectionLabel } from "@/components/ui";
import GameInfoButtons from "@/components/play/GameInfoButtons";
import SiteHeader from "@/components/site/SiteHeader";
import { useTabTitle } from "@/hooks/useTabTitle";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { takeGoParam } from "@/hooks/takeGoParam";
import { useRouter } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions, ResultButton } from "@/components/draft/ModeResults";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { cpuTierColor, DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { createModeDraft, rulesOf, type DraftState } from "@/domain/draft/draft";
import { effectiveRating } from "@/domain/draft/positionPenalty";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import {
  replacementChoices,
  retiringSlot,
  signReplacement,
  SURVIVOR_MIN_POOL,
  survivorLevel,
  survivorFreeAgents,
  survivorOpponent,
  survivorStrength,
  survivorTarget,
} from "@/domain/modes/survivor";
import { drawPool, getPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import type { Player, Roster } from "@/domain/types";
import { useModeDraft } from "@/hooks/useModeDraft";
import PageSkeleton from "@/components/ui/PageSkeleton";
import CenteredMessage from "@/components/ui/CenteredMessage";

/** The run's draft is saved at every step, so a refresh picks it up where it was (src/data/activeGame). A solo run can't be resigned. */
const GAME = { mode: "survivor", label: "Survivor", solo: true };
/** Your best player's card carries the sailboat: he retires if you win. */
const SURVIVOR_TAGS = { retiring: true };

export default function SurvivorPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SurvivorInner />
    </Suspense>
  );
}

// Survivor (src/domain/modes/survivor): one draft, then the same team series
// after series, its best player retiring after every win.

interface RoundResult {
  round: number;
  series: { userWins: number; cpuWins: number; winner: "user" | "cpu" };
  retired?: string;
  signed?: string;
}

/** A run between rounds, saved so a closed tab picks up where it was. */
interface SavedRun {
  seed: string;
  poolId: string;
  /** The run's free agents (the replacements come from here: src/domain/modes/survivor). */
  poolIds: number[];
  /** Your five, by player id, slot by slot. */
  roster: (number | null)[];
  /** Everyone already taken: both drafted teams and every replacement. */
  taken: number[];
  /** The round about to be played (2 or more: round 1 is the draft). */
  round: number;
  /** Runs saved before opponents came from your own pool kept theirs here; it's no longer read. */
  oppPool?: string;
  results: RoundResult[];
}

const SAVE_KEY = "cgm-survivor-run";
const BEST_KEY = "cgm-survivor-best";

function saveRun(run: SavedRun) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(run));
  } catch {}
}

function loadRun(): SavedRun | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SavedRun;
    if (data.round > 1 && Array.isArray(data.roster) && Array.isArray(data.poolIds) && data.poolId) return data;
  } catch {}
  return null;
}

function clearRun() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {}
}

function loadBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(n: number) {
  try {
    if (n > loadBest()) localStorage.setItem(BEST_KEY, String(n));
  } catch {}
}

const wins = (n: number) => `${n} win${n === 1 ? "" : "s"}`;

/** The pool's players by id. */
function playersOf(poolId: string): Map<number, Player> {
  return new Map(getPool(poolId).map((p) => [p.id, p]));
}

function rosterFromIds(poolId: string, ids: (number | null)[]): Roster {
  const byId = playersOf(poolId);
  return ids.map((id) => {
    const player = id == null ? undefined : byId.get(id);
    return player ? { player, paid: 0, userBid: 0, cpuBid: 0 } : null;
  });
}

/** A finished draft holding these two teams, for the results screen of a round with no draft. */
function roundDraft(base: DraftState, userRoster: Roster, cpuRoster: Roster, round: number): DraftState {
  return { ...base, userRoster, cpuRoster, history: [], difficulty: survivorLevel(round), phase: "done" };
}

function Hub({ run, onPlay, onNewRun }: { run: SavedRun | null; onPlay: () => void; onNewRun: (() => void) | null }) {
  const [best, setBest] = useState(0);
  useEffect(() => setBest(loadBest()), []);
  const streak = run ? run.round - 1 : 0;
  return (
    <>
      <SiteHeader />
      <PageMain className="max-w-[1040px]">
        <section className="flex flex-wrap items-center gap-5 rounded-[24px] border border-emerald-900/70 bg-[#06130e] p-6">
          <div className="min-w-0 flex-[1_1_380px]">
            <p className="inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-emerald-300">
              <Icon name="candle" className="text-base" /> Survivor{streak > 0 ? " · your run" : ""}
            </p>
            <h1 className="mt-2 text-[34px] font-title font-extrabold tracking-tight text-white sm:text-[40px]">
              {streak > 0 ? `${wins(streak)} and counting` : "How long can one team last?"}
            </h1>
            <p className="mt-1.5 text-[15px] text-neutral-200">
              {streak > 0
                ? `Next: round ${run!.round} vs ${DIFFICULTY_LABELS[survivorLevel(run!.round)]} CPU`
                : "Draft once. Every series you win, your best player retires and you sign a free agent in his place."}
              {best > 0 && ` · best: ${best}`}
            </p>
          </div>
          <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2">
            <button
              onClick={onPlay}
              className="inline-flex min-h-[60px] items-center justify-center gap-2.5 rounded-2xl bg-emerald-300 text-xl font-button font-extrabold text-neutral-950 transition hover:bg-emerald-200 active:scale-[0.98]"
            >
              <Icon name="play_arrow" className="text-2xl" /> {streak > 0 ? "Pick up the run" : "Start a run"}
            </button>
            {onNewRun && (
              <button onClick={onNewRun} className="min-h-10 text-sm font-semibold text-neutral-400 hover:text-white">
                Start over with a new draft
              </button>
            )}
          </div>
        </section>
        <section aria-labelledby="how-h" className={`${card} flex flex-col gap-2 p-[18px]`}>
          <SectionLabel id="how-h">How it works</SectionLabel>
          <p className="text-sm leading-relaxed text-neutral-300">
            Round 1 is a normal draft against a Starter CPU. After that every round is a fresh CPU team from your own
            pool: a little weaker than yours in round 2, a little closer every round after, and your team doesn&rsquo;t
            get to draft again. Win a best-of-7 and your highest-rated player retires: sign one of the run&rsquo;s free
            agents (a second draw from your pool that nobody drafted) to take his slot. Lose once and the run is over.
          </p>
        </section>
      </PageMain>
    </>
  );
}

/** After a win: who retires, and the leftovers to sign in his place. */
function Replace({ run, onSign }: { run: SavedRun; onSign: (player: Player | null) => void }) {
  const roster = useMemo(() => rosterFromIds(run.poolId, run.roster), [run]);
  const slot = retiringSlot(roster);
  const retiree = roster[slot]!.player;
  const labels = rulesOf(createModeDraft({ category: run.poolId, pool: [], difficulty: "starter" }))
    .slotLabels as string[];
  const byId = playersOf(run.poolId);
  const choices = replacementChoices(
    run.poolIds.map((id) => byId.get(id)).filter((p): p is Player => !!p),
    run.taken,
  );
  return (
    <>
      <SiteHeader />
      <PageMain className="max-w-[720px]">
        <GameInfoButtons mode="survivor" poolId={run.poolId} className="-mb-3" />
        <section className={`${card} flex flex-col gap-2 p-5 text-center`}>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-300">
            {wins(run.round - 1)} · round {run.round} next
          </p>
          <h1 className="text-2xl font-title font-extrabold text-white">{retiree.name} retires</h1>
          <p className="text-sm text-neutral-400">
            Your best player ({retiree.rating}) hangs it up. Pick his replacement at {labels[slot]}; a player out of
            position plays below his rating.
          </p>
        </section>
        <section aria-labelledby="left-h" className="flex flex-col gap-2">
          <SectionLabel id="left-h">Still available ({choices.length})</SectionLabel>
          {choices.length === 0 ? (
            <p className="text-sm text-neutral-400">Nobody&rsquo;s left. The slot stays empty.</p>
          ) : (
            <ul className="flex list-none flex-col gap-1.5 p-0">
              {choices.map((p) => {
                const here = effectiveRating(p.rating, p.positions, slot);
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => onSign(p)}
                      className="flex w-full items-center gap-3 rounded-xl border border-neutral-800 bg-surface px-4 py-2.5 text-left transition hover:border-emerald-400/60"
                    >
                      <span className="font-player min-w-0 flex-1 truncate font-semibold text-white">{p.name}</span>
                      <span className="text-2xs text-neutral-500">{p.positions.join("/")}</span>
                      <span className="w-20 text-right font-num text-sm text-neutral-300">
                        {p.rating}
                        {here !== p.rating && <span className="text-red-300"> → {Math.round(here)}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {choices.length === 0 && (
            <button
              onClick={() => onSign(null)}
              className="min-h-11 rounded-xl bg-emerald-300 font-bold text-neutral-950"
            >
              Play on with four
            </button>
          )}
        </section>
      </PageMain>
    </>
  );
}

type Stage =
  | { kind: "hub"; run: SavedRun | null }
  | { kind: "draft" }
  | { kind: "replace"; run: SavedRun }
  | { kind: "result"; run: SavedRun; draft: DraftState; round: number };

function SurvivorInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const [stage, setStage] = useState<Stage | null>(null);
  const recorded = useRef<string | null>(null);
  // The free agents drawn with this run's draft (saved with the run after round 1).
  const freeAgents = useRef<number[]>([]);
  const { draft, setDraft, bid, pass, place, resume } = useModeDraft(null, undefined, GAME, {
    freeAgents: freeAgents.current,
  });

  const startDraft = useCallback(() => {
    clearRun();
    const seed = `survivor-${Date.now()}`;
    seedBrowserGame(seed);
    // Big enough pools for a full bench of free agents after the draft.
    const poolId = pickRandomPool(SURVIVOR_MIN_POOL, canPlay);
    const pool = drawPool(poolId);
    freeAgents.current = survivorFreeAgents(poolId, pool).map((p) => p.id);
    setDraft(createModeDraft({ category: poolId, pool, difficulty: survivorLevel(1) }));
    recorded.current = null;
    setStage({ kind: "draft" });
    window.scrollTo(0, 0);
  }, [canPlay, setDraft]);

  /** Play `run.round` against a fresh CPU team: no draft, straight to the series. */
  const playRound = useCallback((run: SavedRun) => {
    const base = createModeDraft({ category: run.poolId, pool: [], difficulty: survivorLevel(run.round) });
    const yours = rosterFromIds(run.poolId, run.roster);
    // A fresh team from your own pool, built to a strength a little under yours at first (src/domain/modes/survivor).
    const opp = survivorOpponent(
      run.round,
      run.poolId,
      run.seed,
      survivorTarget(survivorStrength(yours, run.poolId), run.round),
    );
    seedBrowserGame(`${run.seed}:series:${run.round}`);
    recorded.current = null;
    setStage({
      kind: "result",
      run,
      draft: roundDraft(base, yours, opp, run.round),
      round: run.round,
    });
    window.scrollTo(0, 0);
  }, []);

  // Opened from New game's Play: straight into the run (the next round of a saved one, else a new draft).
  useEffect(() => {
    // Mid-draft when the page was left: back into the draft.
    const resumed = resume();
    if (resumed) {
      freeAgents.current = ((resumed.extra as { freeAgents?: number[] } | undefined)?.freeAgents ?? []).slice();
      setDraft(resumed.draft);
      setStage({ kind: "draft" });
      return;
    }
    const run = loadRun();
    if (takeGoParam()) {
      if (run) setStage({ kind: "replace", run });
      else startDraft();
    } else setStage({ kind: "hub", run });
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The round on screen: the draft's (round 1), or a later round's.
  const shown = useMemo((): { draft: DraftState; round: number; run: SavedRun | null } | null => {
    if (stage?.kind === "result") return { draft: stage.draft, round: stage.round, run: stage.run };
    if (stage?.kind === "draft" && draft?.phase === "done") return { draft, round: 1, run: null };
    return null;
  }, [stage, draft]);

  const series = useMemo(
    () =>
      shown
        ? simulateSeries(shown.draft.userRoster, shown.draft.cpuRoster, shown.draft.category, `srv-r${shown.round}`)
        : null,
    [shown],
  );

  // The run as it stands after this round (for the next one), if it was won.
  const after = useMemo((): SavedRun | null => {
    if (!shown || !series || series.winner !== "user") return null;
    const prev = shown.run;
    const results = [
      ...(prev?.results ?? []),
      { round: shown.round, series: { userWins: series.userWins, cpuWins: series.cpuWins, winner: series.winner } },
    ];
    const ids = shown.draft.userRoster.map((e) => e?.player.id ?? null);
    const seed = prev?.seed ?? `survivor-${Date.now()}`;
    return {
      seed,
      poolId: shown.draft.category,
      poolIds: prev?.poolIds ?? freeAgents.current,
      roster: ids,
      taken: prev?.taken ?? [
        ...shown.draft.userRoster.flatMap((e) => (e ? [e.player.id] : [])),
        ...shown.draft.cpuRoster.flatMap((e) => (e ? [e.player.id] : [])),
      ],
      round: shown.round + 1,
      results,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series]);

  // Record the round once: a win saves the run at the replacement step, a loss ends it.
  useEffect(() => {
    if (!shown || !series) return;
    const key = `${shown.run?.seed ?? "draft"}:${shown.round}`;
    if (recorded.current === key) return;
    recorded.current = key;
    if (after) {
      saveRun(after);
      saveBest(shown.round);
    } else clearRun();
  }, [shown, series, after]);

  const sign = (run: SavedRun, player: Player | null) => {
    const roster = rosterFromIds(run.poolId, run.roster);
    const slot = retiringSlot(roster);
    const retired = roster[slot]?.player.name;
    const next = player ? signReplacement(roster, slot, player) : roster.map((e, i) => (i === slot ? null : e));
    const results = run.results.map((r, i) =>
      i === run.results.length - 1 ? { ...r, retired, signed: player?.name } : r,
    );
    const updated: SavedRun = {
      ...run,
      roster: next.map((e) => e?.player.id ?? null),
      taken: player ? [...run.taken, player.id] : run.taken,
      results,
    };
    saveRun(updated);
    playRound(updated);
  };

  useTabTitle(stage && stage.kind !== "hub" && shown ? `Survivor · Round ${shown.round}` : "Survivor");

  if (!stage) return <CenteredMessage busy>Setting up Survivor…</CenteredMessage>;

  if (stage.kind === "hub") {
    const saved = stage.run;
    return (
      <Hub
        run={saved}
        onPlay={() => (saved ? setStage({ kind: "replace", run: saved }) : startDraft())}
        onNewRun={saved ? startDraft : null}
      />
    );
  }

  if (stage.kind === "replace") return <Replace run={stage.run} onSign={(p) => sign(stage.run, p)} />;

  if (stage.kind === "draft" && (!draft || draft.phase !== "done")) {
    if (!draft) return <CenteredMessage busy>Setting up Survivor…</CenteredMessage>;
    return (
      <DraftBoard
        tagExtras={SURVIVOR_TAGS}
        draft={draft}
        categoryName="Survivor · the draft"
        modeId="survivor"
        onBid={bid}
        onPass={pass}
        onPlace={place}
      />
    );
  }

  if (!shown || !series) return <CenteredMessage busy>Playing the series…</CenteredMessage>;

  const { draft: d, round } = shown;
  const won = series.winner === "user";
  const level = survivorLevel(round);
  const userStrength = teamStrength(d.userRoster) + chemistryBoost(d.userRoster, d.category);
  const cpuStrength = teamStrength(d.cpuRoster) + chemistryBoost(d.cpuRoster, d.category);
  const labels = rulesOf(d).slotLabels as string[];
  const retiree = won ? d.userRoster[retiringSlot(d.userRoster)]?.player : undefined;
  const log = [
    ...(shown.run?.results ?? []),
    { round, series: { userWins: series.userWins, cpuWins: series.cpuWins, winner: series.winner } },
  ].reverse();

  return (
    <ModeResults
      tagExtras={SURVIVOR_TAGS}
      key={`${shown.run?.seed ?? "draft"}:${round}`}
      draft={d}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      recapSeries={series}
      resultText={
        won
          ? `ROUND ${round} SURVIVED ${series.userWins}-${series.cpuWins}!`
          : `VOTED OFF ${series.userWins}-${series.cpuWins}`
      }
      status={
        <div className={`${card} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
          <p className="text-[15px] font-bold text-white">
            <Icon name="candle" className="align-[-3px] text-base" />{" "}
            {won ? `${wins(round)} in a row` : `Final streak: ${wins(round - 1)}`}
          </p>
          <p className="text-sm text-neutral-400">
            {won && retiree ? (
              <>
                {retiree.name} retires · next:{" "}
                <span className="font-bold" style={{ color: cpuTierColor(survivorLevel(round + 1)) }}>
                  {DIFFICULTY_LABELS[survivorLevel(round + 1)]} CPU
                </span>
              </>
            ) : (
              <>
                Lost in round {round} to {aOrAn(DIFFICULTY_LABELS[level])} CPU ·{" "}
                <PoolLabel id={d.category} className="inline-flex max-w-[200px] align-bottom" />
              </>
            )}
          </p>
        </div>
      }
      save={
        <ModeSaveIndicator
          difficulty={level}
          gauntletRound={round}
          params={{
            mode: "survivor",
            category: d.category,
            userRoster: serializeModeRoster(d.userRoster, labels),
            cpuRoster: serializeModeRoster(d.cpuRoster, labels),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
            userWon: won,
            draftHistory: historyOf(d.history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={
        won && after ? (
          <>
            <ResultButton onClick={() => setStage({ kind: "replace", run: after })}>
              Replace {retiree?.name.split(" ").slice(-1)[0] ?? "him"} <Icon name="arrow_forward" />
            </ResultButton>
            <ResultButton variant="quiet" onClick={() => router.push("/")}>
              Home
            </ResultButton>
          </>
        ) : (
          <ResultActions origin="home" mode="survivor" onRunItBack={startDraft} />
        )
      }
    >
      {log.length > 1 && (
        <section aria-labelledby="runlog-h" className={`${card} px-5 py-4`}>
          <SectionLabel id="runlog-h">Run so far</SectionLabel>
          <ul className="mt-2 list-none p-0">
            {log.map((r) => (
              <li
                key={r.round}
                className="flex items-center gap-3 border-b border-[#1c1c1c] py-2.5 text-sm last:border-0"
              >
                <span className="w-8 font-num text-neutral-400">R{r.round}</span>
                <span className="min-w-0 flex-1 truncate text-neutral-400">
                  {r.retired ? `${r.retired} out${r.signed ? `, ${r.signed} in` : ""}` : ""}
                </span>
                <span
                  className={`w-10 text-right font-num font-bold ${r.series.winner === "user" ? "text-green-300" : "text-red-300"}`}
                >
                  {r.series.userWins}-{r.series.cpuWins}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </ModeResults>
  );
}

const aOrAn = (w: string) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);
