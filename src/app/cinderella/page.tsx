"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { card, PageMain, SectionLabel } from "@/components/ui";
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
import { createModeDraft, rulesOf } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import {
  CINDERELLA_RAISE,
  CINDERELLA_ROUND_COUNT,
  CINDERELLA_ROUNDS,
  CINDERELLA_START_BUDGET,
  cinderellaBudget,
  cinderellaRound,
} from "@/domain/modes/cinderella";
import { drawPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { STARTING_BUDGET } from "@/domain/types";
import { useModeDraft } from "@/hooks/useModeDraft";
import PageSkeleton from "@/components/ui/PageSkeleton";
import CenteredMessage from "@/components/ui/CenteredMessage";

export default function CinderellaPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CinderellaInner />
    </Suspense>
  );
}

// Cinderella (src/domain/modes/cinderella): the 16 seed's run through six
// rounds, short on money every round, one loss and it's over.

interface RoundResult {
  round: number;
  poolId: string;
  budget: number;
  series: { userWins: number; cpuWins: number; winner: "user" | "cpu" };
}

interface SavedRun {
  round: number;
  results: RoundResult[];
}

const SAVE_KEY = "cgm-cinderella-run";
const BEST_KEY = "cgm-cinderella-best";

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
    if (data.round > 1 && data.round <= CINDERELLA_ROUND_COUNT && Array.isArray(data.results)) return data;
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

/** The six rounds as a bracket ladder: rounds won lit, the one you're in outlined. */
function Ladder({ round, lost = false }: { round: number; lost?: boolean }) {
  return (
    <ol aria-label="The tournament" className="m-0 flex list-none gap-1.5 p-0">
      {CINDERELLA_ROUNDS.map((r, i) => {
        const n = i + 1;
        const won = n < round;
        const current = n === round;
        const hex = cpuTierColor(r.difficulty);
        return (
          <li
            key={r.name}
            aria-current={current ? "step" : undefined}
            className={`flex min-w-0 flex-1 flex-col gap-1 rounded-xl border px-2 py-2 text-center ${current ? (lost ? "border-red-400/60 bg-red-500/5" : "border-amber-300 bg-amber-300/5") : "border-neutral-800 bg-surface"}`}
          >
            <span
              className={`truncate text-3xs font-bold uppercase tracking-wide ${won ? "text-amber-300" : current ? "text-white" : "text-neutral-500"}`}
            >
              <span className="sm:hidden">{r.short}</span>
              <span className="hidden sm:inline">{r.name}</span>
            </span>
            <span className="truncate text-3xs font-semibold" style={{ color: hex }}>
              {DIFFICULTY_LABELS[r.difficulty]}
            </span>
            <span className="font-mono text-2xs text-neutral-400">${cinderellaBudget(n)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Hub({ run, onPlay, onNewRun }: { run: SavedRun; onPlay: () => void; onNewRun: (() => void) | null }) {
  const [best, setBest] = useState(0);
  useEffect(() => setBest(loadBest()), []);
  const next = cinderellaRound(run.round);
  const won = run.round - 1;
  return (
    <>
      <SiteHeader />
      <PageMain className="max-w-[1040px]">
        <section className="flex flex-wrap items-center gap-5 rounded-[24px] border border-amber-900/70 bg-[#151005] p-6">
          <div className="min-w-0 flex-[1_1_380px]">
            <p className="inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-amber-300">
              <Icon name="wand_stars" className="text-base" /> Cinderella{won > 0 ? " · your run" : ""}
            </p>
            <h1 className="mt-2 text-[34px] font-extrabold tracking-tight text-white sm:text-[40px]">
              {won > 0 ? `Into the ${next.name}` : "Can the 16 seed go all the way?"}
            </h1>
            <p className="mt-1.5 text-[15px] text-neutral-200">
              {won > 0
                ? `Next: ${DIFFICULTY_LABELS[next.difficulty]} CPU · you have $${cinderellaBudget(run.round)} to their $${STARTING_BUDGET}`
                : `You start with $${CINDERELLA_START_BUDGET} to every CPU's $${STARTING_BUDGET}. Each win adds $${CINDERELLA_RAISE}. One loss and you're done.`}
              {best > 0 && ` · best: ${best === CINDERELLA_ROUND_COUNT ? "champion" : `${best} won`}`}
            </p>
          </div>
          <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2">
            <button
              onClick={onPlay}
              className="inline-flex min-h-[60px] items-center justify-center gap-2.5 rounded-2xl bg-amber-300 text-xl font-extrabold text-neutral-950 transition hover:bg-amber-200 active:scale-[0.98]"
            >
              <Icon name="play_arrow" className="text-2xl" /> {won > 0 ? `Play the ${next.name}` : "Start a run"}
            </button>
            {onNewRun && (
              <button onClick={onNewRun} className="min-h-10 text-sm font-semibold text-neutral-400 hover:text-white">
                Start over from the Round of 64
              </button>
            )}
          </div>
        </section>

        <section aria-labelledby="bracket-h" className="flex flex-col gap-2.5">
          <SectionLabel id="bracket-h">The tournament</SectionLabel>
          <Ladder round={run.round} />
        </section>

        <section aria-labelledby="how-h" className={`${card} flex flex-col gap-2 p-[18px]`}>
          <SectionLabel id="how-h">How it works</SectionLabel>
          <p className="text-sm leading-relaxed text-neutral-300">
            Six rounds, each a fresh draft from a random pool and a best-of-7. The CPU always has the full $
            {STARTING_BUDGET} and gets better every round; you get ${CINDERELLA_RAISE} more for every win. Luck is on:
            the better team usually wins a series, not always. That&rsquo;s how upsets happen.
          </p>
        </section>
      </PageMain>
    </>
  );
}

function RunLog({ results }: { results: RoundResult[] }) {
  return (
    <ul className="mt-2 list-none p-0">
      {results.map((r) => (
        <li key={r.round} className="flex items-center gap-3 border-b border-[#1c1c1c] py-2.5 text-sm last:border-0">
          <span className="w-12 font-mono text-neutral-400">{cinderellaRound(r.round).short}</span>
          <PoolLabel id={r.poolId} className="min-w-0 flex-1" />
          <span className="w-10 font-mono text-neutral-400">${r.budget}</span>
          <span
            className={`w-10 text-right font-mono font-bold ${r.series.winner === "user" ? "text-green-300" : "text-red-300"}`}
          >
            {r.series.userWins}-{r.series.cpuWins}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CinderellaInner() {
  const router = useRouter();
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const [run, setRun] = useState<SavedRun | null>(null);
  const [hub, setHub] = useState<{ run: SavedRun; resumed: boolean } | null>(null);
  const recordedRound = useRef<number | null>(null);

  const startRound = useCallback(
    (round: number, results: RoundResult[]) => {
      seedBrowserGame(`cinderella-${Date.now()}-r${round}`);
      const poolId = pickRandomPool();
      setDraft(
        createModeDraft({
          category: poolId,
          pool: drawPool(poolId),
          difficulty: cinderellaRound(round).difficulty,
          userBudget: cinderellaBudget(round),
          cpuBudget: STARTING_BUDGET,
        }),
      );
      setRun({ round, results });
      setHub(null);
      recordedRound.current = null;
      window.scrollTo(0, 0);
    },
    [setDraft],
  );

  useEffect(() => {
    const saved = loadRun();
    // Opened from New game's Play: straight into the next round (of a saved run, or a new one).
    if (takeGoParam()) startRound(saved?.round ?? 1, saved?.results ?? []);
    else setHub(saved ? { run: saved, resumed: true } : { run: { round: 1, results: [] }, resumed: false });
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const done = draft?.phase === "done";
  const round = run?.round ?? 0;
  const series = useMemo(
    () =>
      draft && done && round
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `cin-r${round}`)
        : null,
    [draft, done, round],
  );

  // Record the finished round once: a win moves the run on (or wins the title), a loss ends it.
  useEffect(() => {
    if (!series || !run || !draft || recordedRound.current === run.round) return;
    recordedRound.current = run.round;
    const results = [
      ...run.results,
      {
        round: run.round,
        poolId: draft.category,
        budget: cinderellaBudget(run.round),
        series: { userWins: series.userWins, cpuWins: series.cpuWins, winner: series.winner },
      },
    ];
    setRun({ round: run.round, results });
    if (series.winner === "user") saveBest(run.round);
    if (series.winner === "user" && run.round < CINDERELLA_ROUND_COUNT) saveRun({ round: run.round + 1, results });
    else clearRun();
  }, [series, run, draft]);

  useTabTitle(
    hub
      ? hub.run.round > 1
        ? `Cinderella · ${cinderellaRound(hub.run.round).name}`
        : "Cinderella"
      : run
        ? `Cinderella · ${cinderellaRound(run.round).name}`
        : null,
  );

  if (hub) {
    return (
      <Hub
        run={hub.run}
        onPlay={() => startRound(hub.run.round, hub.run.results)}
        onNewRun={
          hub.resumed
            ? () => {
                clearRun();
                setHub({ run: { round: 1, results: [] }, resumed: false });
              }
            : null
        }
      />
    );
  }

  if (!draft || !run) return <CenteredMessage busy>Setting up the tournament…</CenteredMessage>;

  const stage = cinderellaRound(run.round);
  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={`Cinderella · ${stage.name}`}
        modeId="cinderella"
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={
          <div className={`${card} flex flex-col gap-3 px-4 py-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-bold text-amber-300">
                <Icon name="wand_stars" className="align-[-3px] text-base" /> {stage.name}
                <span className="font-normal text-neutral-400">
                  {" "}
                  · ${cinderellaBudget(run.round)} vs ${STARTING_BUDGET}
                </span>
              </span>
              <span className="text-neutral-400">
                <span className="font-bold" style={{ color: cpuTierColor(stage.difficulty) }}>
                  {DIFFICULTY_LABELS[stage.difficulty]} CPU
                </span>{" "}
                · <PoolLabel id={draft.category} className="inline-flex max-w-[220px] align-bottom" />
              </span>
            </div>
            <Ladder round={run.round} />
          </div>
        }
      />
    );
  }

  const won = series.winner === "user";
  const champion = won && run.round === CINDERELLA_ROUND_COUNT;
  const userStrength = teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category);
  const cpuStrength = teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category);
  const labels = rulesOf(draft).slotLabels as string[];
  const next = cinderellaRound(run.round + 1);

  const status = (
    <div className={`${card} flex flex-col gap-3 px-4 py-3`}>
      <p className="text-center text-[15px] font-bold text-white">
        {champion
          ? "👑 Champions. The 16 seed cut down the nets."
          : won
            ? `On to the ${next.name}: $${cinderellaBudget(run.round + 1)} vs a ${DIFFICULTY_LABELS[next.difficulty]} CPU`
            : `Out in the ${stage.name}`}
      </p>
      <Ladder round={champion ? CINDERELLA_ROUND_COUNT + 1 : won ? run.round + 1 : run.round} lost={!won} />
    </div>
  );

  return (
    <ModeResults
      key={run.round}
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      recapSeries={series}
      resultText={
        champion
          ? `NATIONAL CHAMPIONS ${series.userWins}-${series.cpuWins}!`
          : won
            ? `${stage.name.toUpperCase()} WON ${series.userWins}-${series.cpuWins}!`
            : `ELIMINATED ${series.userWins}-${series.cpuWins}`
      }
      status={status}
      save={
        <ModeSaveIndicator
          difficulty={stage.difficulty}
          params={{
            mode: "cinderella",
            category: draft.category,
            userRoster: serializeModeRoster(draft.userRoster, labels),
            cpuRoster: serializeModeRoster(draft.cpuRoster, labels),
            userAvgRating: userStrength,
            cpuAvgRating: cpuStrength,
            seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
            userWon: won,
            draftHistory: historyOf(draft.history),
            seriesLog: seriesLogOf(series),
          }}
        />
      }
      actions={
        won && !champion ? (
          <>
            <ResultButton onClick={() => startRound(run.round + 1, run.results)}>
              {next.name} <Icon name="arrow_forward" />
            </ResultButton>
            <ResultButton variant="quiet" onClick={() => router.push("/")}>
              Home
            </ResultButton>
          </>
        ) : (
          <ResultActions
            origin="home"
            mode="cinderella"
            onRunItBack={() => {
              clearRun();
              startRound(1, []);
            }}
          />
        )
      }
    >
      {run.results.length > 1 && (
        <section aria-labelledby="runlog-h" className={`${card} px-5 py-4`}>
          <SectionLabel id="runlog-h">Run so far</SectionLabel>
          <RunLog results={[...run.results].reverse()} />
        </section>
      )}
    </ModeResults>
  );
}
