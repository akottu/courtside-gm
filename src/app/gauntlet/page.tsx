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
import { cpuTierColor, DIFFICULTY_LABELS, type CpuDifficulty } from "@/domain/cpu/cpu";
import { createModeDraft, rulesOf } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { drawPool } from "@/domain/players/pools";
import { SOLO_GAUNTLET_TIERS, soloGauntletTierIndex } from "@/domain/modes/soloGauntlet";
import { MIN_RANDOM_POOL, pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { seedBrowserGame } from "@/domain/rng";
import { simulateScoredSeries, teamStrength } from "@/domain/simulation/simulation";
import { useModeDraft } from "@/hooks/useModeDraft";
import PageSkeleton from "@/components/ui/PageSkeleton";
import CenteredMessage from "@/components/ui/CenteredMessage";

/** Each round's draft is saved at every step, so a refresh picks it up where it was (src/data/activeGame). A solo run can't be resigned. */
const GAME = { mode: "gauntlet", label: "Gauntlet", solo: true };

export default function GauntletPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GauntletInner />
    </Suspense>
  );
}

// Gauntlet, the single-player streak mode: a fresh draft every round against
// a tougher CPU, until you lose a series. (The group elimination mode, also
// stored as "gauntlet" in group_matches, is shown as The Cut.)

// 7 levels, 5 rounds each; Legend runs until you lose (src/domain/modes/soloGauntlet).
const GAUNTLET_TIERS = SOLO_GAUNTLET_TIERS;
const tierIndexForRound = soloGauntletTierIndex;
const tierForRound = (round: number) => GAUNTLET_TIERS[tierIndexForRound(round)];

function roundInTier(round: number): number {
  let acc = 0;
  for (const tier of GAUNTLET_TIERS) {
    if (tier.rounds === Infinity || round <= acc + tier.rounds) return round - acc;
    acc += tier.rounds;
  }
  return round;
}

// ── Run persistence (resume a run later) ────────────────────────────
interface RoundResult {
  round: number;
  poolId: string;
  difficulty: CpuDifficulty;
  tierName: string;
  series: { userWins: number; cpuWins: number; winner: "user" | "cpu" };
}

interface SavedRun {
  round: number;
  results: RoundResult[];
}

const SAVE_KEY = "cgm-gauntlet-run"; // kept so runs from before the rename resume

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
    if (data.round > 1 && Array.isArray(data.results)) return data;
  } catch {}
  return null;
}

function clearRun() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {}
}

const wins = (n: number) => `${n} win${n === 1 ? "" : "s"}`;

// Tier colours as hex, by tier name (the CPU levels' yellow-to-red gradient).
const TIER_HEX: Record<string, string> = Object.fromEntries(
  GAUNTLET_TIERS.map((t) => [t.name, cpuTierColor(t.difficulty)]),
);

const BEST_KEY = "cgm-gauntlet-best";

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

/** Names short enough for seven to sit side by side on a phone. */
const SHORT_TIER: Record<string, string> = { "Hall of Fame": "HOF" };

/** The seven tiers, the one you're in lit up, rounds cleared as pips. */
function Climb({ round, compact = false }: { round: number; compact?: boolean }) {
  const now = tierIndexForRound(round);
  const inTier = roundInTier(round);
  return (
    <ol aria-label="The climb" className={`m-0 flex list-none p-0 ${compact ? "gap-1.5" : "flex-wrap gap-2"}`}>
      {GAUNTLET_TIERS.map((t, i) => {
        const hex = TIER_HEX[t.name];
        const done = i < now;
        const current = i === now;
        const endless = t.rounds === Infinity;
        if (compact)
          return (
            <li key={t.name} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="h-1.5 w-full rounded-full" style={{ background: done || current ? hex : "#262626" }} />
              <span
                className={`block w-full truncate text-center text-3xs font-bold sm:text-2xs ${current ? "text-white" : "text-neutral-500"}`}
                title={t.name}
              >
                {SHORT_TIER[t.name] ?? t.name}
              </span>
            </li>
          );
        return (
          <li
            key={t.name}
            aria-current={current ? "step" : undefined}
            className={`flex min-w-0 flex-[1_1_120px] flex-col gap-2 rounded-[14px] border p-3 ${current ? "bg-[#140f1f]" : "border-neutral-800 bg-surface"}`}
            style={current ? { borderColor: hex } : undefined}
          >
            <span className="text-[13px] font-extrabold" style={{ color: done || current ? hex : "#a3a3a3" }}>
              {t.name}
            </span>
            <span className="flex gap-[3px]" aria-hidden>
              {endless ? (
                <span
                  className="h-1.5 flex-1 rounded-full"
                  style={{
                    background: current ? hex : "repeating-linear-gradient(90deg,#262626 0 10px,transparent 10px 14px)",
                  }}
                />
              ) : (
                Array.from({ length: t.rounds }, (_, k) => (
                  <span
                    key={k}
                    className="h-1.5 flex-1 rounded-full"
                    style={{
                      background:
                        done || (current && k < inTier - 1) ? hex : current && k === inTier - 1 ? "#fafafa" : "#262626",
                    }}
                  />
                ))
              )}
            </span>
            <span className="text-2xs text-neutral-400">
              {done
                ? "cleared"
                : current
                  ? endless
                    ? `round ${inTier}`
                    : `round ${inTier} of ${t.rounds}`
                  : endless
                    ? "forever"
                    : `${t.rounds} rounds`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Above the draft board: where this round sits in the run. */
function TierProgress({ round, poolId }: { round: number; poolId: string }) {
  const tier = tierForRound(round);
  return (
    <div className={`${card} flex flex-col gap-3 px-4 py-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="inline-flex items-center gap-2 font-bold text-rose-300">
          <Icon name="local_fire_department" className="text-rose-400" />
          Round {round}
          <span className="font-normal text-neutral-400">· {wins(round - 1)} so far</span>
        </span>
        <span className="text-neutral-400">
          <span className="font-bold" style={{ color: TIER_HEX[tier.name] }}>
            {DIFFICULTY_LABELS[tier.difficulty] ?? tier.name} CPU
          </span>{" "}
          · <PoolLabel id={poolId} className="inline-flex max-w-[220px] align-bottom" />
        </span>
      </div>
      <Climb round={round} compact />
    </div>
  );
}

/** Between runs: your streak, the climb, and the button to play the next round. */
function GauntletHub({ run, onPlay, onNewRun }: { run: SavedRun; onPlay: () => void; onNewRun: (() => void) | null }) {
  const [best, setBest] = useState(0);
  useEffect(() => setBest(loadBest()), []);
  const tier = tierForRound(run.round);
  const streak = run.round - 1;
  const recent = [...run.results].reverse().slice(0, 5);
  return (
    <>
      {/* The header's title is the way home (the draft screens hide it). */}
      <SiteHeader />
      <PageMain className="max-w-[1040px]">
        <section className="flex flex-wrap items-center gap-5 rounded-[24px] border border-rose-900 bg-[#110b1a] p-6">
          <div className="min-w-0 flex-[1_1_380px]">
            <p className="inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-rose-300">
              <Icon name="local_fire_department" className="text-rose-400" /> Gauntlet{streak > 0 ? " · your run" : ""}
            </p>
            <h1 className="mt-2 text-[34px] font-title font-extrabold tracking-tight text-white sm:text-[40px]">
              {streak > 0 ? (
                <>
                  <span className="font-num text-rose-300">{streak}</span> {streak === 1 ? "win" : "wins"} in a row
                </>
              ) : (
                "How far can you go?"
              )}
            </h1>
            <p className="mt-1.5 text-[15px] text-neutral-200">
              {streak > 0
                ? `Next: round ${run.round} vs ${aOrAn(DIFFICULTY_LABELS[tier.difficulty] ?? tier.name)} CPU`
                : "A fresh draft every round against a tougher CPU. Lose one series and the run is over."}
              {best > 0 && ` · best ever: ${best}`}
            </p>
          </div>
          <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2">
            <button
              onClick={onPlay}
              className="inline-flex min-h-[60px] items-center justify-center gap-2.5 rounded-2xl bg-rose-400 text-xl font-button font-extrabold text-neutral-950 transition hover:bg-rose-300 active:scale-[0.98]"
            >
              <Icon name="play_arrow" className="text-2xl" /> {streak > 0 ? `Play round ${run.round}` : "Start a run"}
            </button>
            <p className="text-center text-[13px] text-neutral-300">Random pool · one series lost ends the run</p>
            {onNewRun && (
              <button onClick={onNewRun} className="min-h-10 text-sm font-semibold text-neutral-400 hover:text-white">
                Start over from round 1
              </button>
            )}
          </div>
        </section>

        <section aria-labelledby="climb-h" className="flex flex-col gap-2.5">
          <SectionLabel id="climb-h">The climb</SectionLabel>
          <Climb round={run.round} />
        </section>

        <div className="flex flex-wrap items-start gap-5">
          {recent.length > 0 && (
            <section aria-labelledby="log-h" className={`${card} min-w-0 flex-[1_1_420px] p-[18px]`}>
              <div className="flex items-baseline justify-between">
                <SectionLabel id="log-h">Run so far</SectionLabel>
                {run.results.length > recent.length && (
                  <span className="text-[13px] text-neutral-400">
                    last {recent.length} of {run.results.length}
                  </span>
                )}
              </div>
              <RunLog results={recent} />
            </section>
          )}
          <section aria-labelledby="odds-h" className={`${card} flex min-w-0 flex-[1_1_280px] flex-col gap-2 p-[18px]`}>
            <SectionLabel id="odds-h">How it&rsquo;s decided</SectionLabel>
            <p className="text-sm leading-relaxed text-neutral-300">
              Each round is a 7-game series, and no luck: the higher power always takes it. Level scores go to the team
              with more chemistry, then to you.
            </p>
            <p className="text-sm leading-relaxed text-neutral-300">
              Five rounds per tier, then Legend for as long as you last.
            </p>
          </section>
        </div>
      </PageMain>
    </>
  );
}

const aOrAn = (w: string) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);

function RunLog({ results }: { results: RoundResult[] }) {
  return (
    <ul className="mt-2 list-none p-0">
      {results.map((r) => (
        <li key={r.round} className="flex items-center gap-3 border-b border-[#1c1c1c] py-2.5 text-sm last:border-0">
          <span className="w-8 font-num text-neutral-400">R{r.round}</span>
          <PoolLabel id={r.poolId} className="min-w-0 flex-1" />
          <span className="w-[84px] text-neutral-400">{r.tierName}</span>
          <span
            className={`w-10 text-right font-num font-bold ${r.series.winner === "user" ? "text-green-300" : "text-red-300"}`}
          >
            {r.series.userWins}-{r.series.cpuWins}
          </span>
        </li>
      ))}
    </ul>
  );
}

function GauntletInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const [run, setRun] = useState<SavedRun | null>(null);
  const { draft, setDraft, bid, pass, place, resume } = useModeDraft(null, undefined, GAME, { run });
  // The hub shows before a run starts (or resumes); null once a round is drafting.
  const [hub, setHub] = useState<{ run: SavedRun; resumed: boolean } | null>(null);
  const recordedRound = useRef<number | null>(null);

  const startRound = useCallback(
    (round: number, results: RoundResult[]) => {
      seedBrowserGame(`gauntlet-${Date.now()}-r${round}`);
      const poolId = pickRandomPool(MIN_RANDOM_POOL, canPlay);
      setDraft(
        createModeDraft({ category: poolId, pool: drawPool(poolId), difficulty: tierForRound(round).difficulty }),
      );
      setRun({ round, results });
      setHub(null);
      recordedRound.current = null;
      window.scrollTo(0, 0);
    },
    [canPlay, setDraft],
  );

  // localStorage is read after mount so the server and client renders agree.
  useEffect(() => {
    // Mid-round when the page was left: back into that round's draft.
    const resumed = resume();
    const resumedRun = (resumed?.extra as { run?: SavedRun } | undefined)?.run;
    if (resumed && resumedRun) {
      setRun(resumedRun);
      setDraft(resumed.draft);
      return;
    }
    const saved = loadRun();
    // Opened from New game's Play: straight into the next round (of a saved run, or a new one).
    if (takeGoParam()) startRound(saved?.round ?? 1, saved?.results ?? []);
    else setHub(saved ? { run: saved, resumed: true } : { run: { round: 1, results: [] }, resumed: false });
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const done = draft?.phase === "done";
  const round = run?.round ?? 0;
  // Keyed on the round number, not the run object: recording the result
  // updates the run, and the series must not be re-simulated when it does.
  const series = useMemo(
    () =>
      draft && done && round
        ? simulateScoredSeries(draft.userRoster, draft.cpuRoster, draft.category, `gnt-r${round}`)
        : null,
    [draft, done, round],
  );

  // Record the finished round once: a win saves progress (so a closed tab
  // resumes at the next round), a loss ends the run.
  useEffect(() => {
    if (!series || !run || !draft || recordedRound.current === run.round) return;
    recordedRound.current = run.round;
    const tier = tierForRound(run.round);
    const results = [
      ...run.results,
      {
        round: run.round,
        poolId: draft.category,
        difficulty: tier.difficulty,
        tierName: tier.name,
        series: { userWins: series.userWins, cpuWins: series.cpuWins, winner: series.winner },
      },
    ];
    setRun({ round: run.round, results });
    if (series.winner === "user") {
      saveRun({ round: run.round + 1, results });
      saveBest(run.round);
    } else clearRun();
  }, [series, run, draft]);

  useTabTitle(
    hub
      ? hub.run.round > 1
        ? `Gauntlet · Round ${hub.run.round}`
        : "Gauntlet"
      : run
        ? `Gauntlet · Round ${run.round}`
        : null,
  );

  if (hub) {
    return (
      <GauntletHub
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

  if (!draft || !run) {
    return <CenteredMessage busy>Setting up the Gauntlet…</CenteredMessage>;
  }

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={`Gauntlet · Round ${run.round}`}
        modeId="gauntlet"
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={<TierProgress round={run.round} poolId={draft.category} />}
      />
    );
  }

  const won = series.winner === "user";
  const tier = tierForRound(run.round);
  const nextTier = tierForRound(run.round + 1);
  const tierUp = won && nextTier.name !== tier.name;
  const userStrength = teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category);
  const cpuStrength = teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category);
  const labels = rulesOf(draft).slotLabels as string[];
  const streak = won ? run.round : run.round - 1;

  const status = (
    <div className="flex flex-col gap-3">
      <div className={`${card} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
        <p className="inline-flex items-center gap-2 text-[15px] font-bold text-white">
          <Icon name="local_fire_department" className="text-rose-400" />
          {won ? `${wins(streak)} in a row` : `Final streak: ${wins(streak)}`}
        </p>
        <p className="text-sm text-neutral-400">
          {won ? (
            <>
              Next: round {run.round + 1} vs{" "}
              <span className="font-bold" style={{ color: TIER_HEX[nextTier.name] }}>
                {DIFFICULTY_LABELS[nextTier.difficulty]} CPU
              </span>
            </>
          ) : (
            <>
              Lost in round {run.round} · {tier.name} tier
            </>
          )}
        </p>
      </div>
      {tierUp && (
        <div className="flex items-center justify-center gap-2 rounded-[18px] border border-rose-400/40 bg-[#140f1f] px-4 py-3 text-sm font-bold">
          <span className="text-xs uppercase tracking-[0.16em] text-rose-300">Tier up</span>
          <span style={{ color: TIER_HEX[tier.name] }}>{tier.name}</span>
          <Icon name="arrow_forward" className="text-neutral-400" />
          <span style={{ color: TIER_HEX[nextTier.name] }}>{nextTier.name}</span>
        </div>
      )}
    </div>
  );

  return (
    <ModeResults
      // Not a best-of-7 (NO_SERIES_ODDS_MODES, domain/simulation/goingIn.ts): no odds going in.
      odds={null}
      // Remount per round so each round saves (and pays out) on its own.
      key={run.round}
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      recapSeries={series}
      resultText={
        won
          ? `ROUND ${run.round} CLEARED ${series.userWins}-${series.cpuWins}!`
          : `ELIMINATED ${series.userWins}-${series.cpuWins}`
      }
      status={status}
      save={
        <ModeSaveIndicator
          difficulty={tier.difficulty}
          gauntletRound={run.round}
          params={{
            mode: "gauntlet",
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
        won ? (
          <>
            <ResultButton onClick={() => startRound(run.round + 1, run.results)}>
              Next Round <Icon name="arrow_forward" />
            </ResultButton>
            <ResultButton variant="quiet" onClick={() => router.push("/")}>
              Home
            </ResultButton>
          </>
        ) : (
          <ResultActions
            origin="home"
            mode="gauntlet"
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
