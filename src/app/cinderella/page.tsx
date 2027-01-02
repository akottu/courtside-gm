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
  CINDERELLA_ROUND_COUNT,
  CINDERELLA_ROUNDS,
  CINDERELLA_WINS_NEEDED,
  seedFacility,
  upgradedAfter,
  WEEKEND_FACILITIES,
  yourFacility,
  cinderellaBracket,
  cinderellaRound,
  REGIONS,
  teamLabel,
  yourPath,
  type Bracket,
  type BracketTeam,
} from "@/domain/modes/cinderella";
import CinderellaBracket from "@/components/draft/CinderellaBracket";
import { drawPool } from "@/domain/players/pools";
import { MIN_RANDOM_POOL, pickRandomPool } from "@/domain/players/randomPool";
import { useOwnedPools } from "@/hooks/OwnedPools";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { STARTING_BUDGET } from "@/domain/types";
import { useModeDraft } from "@/hooks/useModeDraft";
import PageSkeleton from "@/components/ui/PageSkeleton";
import CenteredMessage from "@/components/ui/CenteredMessage";

/** Each round's draft is saved at every step, so a refresh picks it up where it was (src/data/activeGame). A solo run can't be resigned. */
const GAME = { mode: "cinderella", label: "Cinderella", solo: true };

export default function CinderellaPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CinderellaInner />
    </Suspense>
  );
}

// Cinderella (src/domain/modes/cinderella): the 16 seed's run through a
// 64-team bracket of AI GMs, full money every round, one loss and it's over.

interface RoundResult {
  round: number;
  poolId: string;
  /** The points too (userScore, cpuScore); runs saved before they were kept have none. */
  series: { userWins: number; cpuWins: number; winner: "user" | "cpu"; userScore?: number; cpuScore?: number };
}

/** A run: its bracket's seed and the rounds played. */
interface SavedRun {
  seed: string;
  results: RoundResult[];
}

const SAVE_KEY = "cgm-cinderella-run-v2";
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
    if (typeof data.seed === "string" && Array.isArray(data.results) && data.results.length < CINDERELLA_ROUND_COUNT)
      return data;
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

const newRun = (): SavedRun => ({ seed: `cin-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, results: [] });
const bracketOf = (run: SavedRun) =>
  cinderellaBracket(
    run.seed,
    run.results.map((r) => r.series),
  );

/** "(1) Whitfield · Legend · Elite Campus" */
function OpponentLine({ team }: { team: BracketTeam }) {
  return (
    <span>
      <span className="font-team text-white">{teamLabel(team)}</span>
      {team.level && (
        <>
          {" "}
          ·{" "}
          <span className="font-bold" style={{ color: cpuTierColor(team.level) }}>
            {DIFFICULTY_LABELS[team.level]}
          </span>
        </>
      )}{" "}
      · <span className="text-neutral-300">{team.facility.name}</span>
    </span>
  );
}

/** Your six rounds: whom you beat (or lost to), whom you face now, and the rounds still to come. */
function Ladder({ bracket }: { bracket: Bracket }) {
  const path = yourPath(bracket);
  const steps = CINDERELLA_ROUNDS.map((r, i) => {
    const game = path[i];
    const them = game ? (game.a.you ? game.b : game.a) : null;
    const won = !!game?.winner?.you;
    const lost = !!game?.winner && !won;
    const current = !!game && !game.winner;
    const score = game?.score
      ? won
        ? `W ${game.score[0]}-${game.score[1]}`
        : `L ${game.score[1]}-${game.score[0]}`
      : null;
    const box = current
      ? "border-amber-300 bg-amber-300/5"
      : lost
        ? "border-red-400/60 bg-red-500/5"
        : won
          ? "border-amber-300/30"
          : "border-neutral-800 bg-surface";
    const roundTone = won ? "text-amber-300" : current ? "text-white" : "text-neutral-500";
    return { r, them, won, current, score, box, roundTone };
  });
  return (
    <>
      {/* A phone: a row per round, the opponent and result on one line. */}
      <ol aria-label="Your path" className="m-0 flex list-none flex-col gap-1 p-0 sm:hidden">
        {steps.map(({ r, them, won, current, score, box, roundTone }) => (
          <li
            key={r.name}
            aria-current={current ? "step" : undefined}
            className={`flex min-h-9 items-center gap-2.5 rounded-lg border px-3 py-1.5 ${box}`}
          >
            <span className={`w-11 shrink-0 text-3xs font-bold uppercase tracking-wide ${roundTone}`}>{r.short}</span>
            {them ? (
              <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                <span className="min-w-0 truncate text-xs text-neutral-200">
                  ({them.seed}) {them.name}
                </span>
                {them.level && (
                  <span className="shrink-0 text-3xs font-semibold" style={{ color: cpuTierColor(them.level) }}>
                    {DIFFICULTY_LABELS[them.level]}
                  </span>
                )}
              </span>
            ) : (
              <span className="flex-1 text-xs text-neutral-600">To be decided</span>
            )}
            {score && (
              <span className={`shrink-0 font-num text-xs font-bold ${won ? "text-green-300" : "text-red-300"}`}>
                {score}
              </span>
            )}
          </li>
        ))}
      </ol>
      {/* Wider: a column per round. */}
      <ol aria-label="Your path" className="m-0 hidden list-none gap-1.5 p-0 sm:flex">
        {steps.map(({ r, them, won, current, score, box, roundTone }) => (
          <li
            key={r.name}
            aria-current={current ? "step" : undefined}
            className={`flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl border px-1.5 py-2 text-center ${box}`}
          >
            <span className={`truncate text-3xs font-bold uppercase tracking-wide ${roundTone}`}>{r.name}</span>
            <span className="truncate text-3xs text-neutral-300">{them ? `(${them.seed}) ${them.name}` : "?"}</span>
            {them?.level ? (
              <span className="truncate text-3xs font-semibold" style={{ color: cpuTierColor(them.level) }}>
                {DIFFICULTY_LABELS[them.level]}
              </span>
            ) : (
              <span className="text-3xs text-neutral-600">·</span>
            )}
            {score && (
              <span className={`font-num text-2xs font-bold ${won ? "text-green-300" : "text-red-300"}`}>{score}</span>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}

function Hub({ run, onPlay, onNewRun }: { run: SavedRun; onPlay: () => void; onNewRun: (() => void) | null }) {
  const [best, setBest] = useState(0);
  useEffect(() => setBest(loadBest()), []);
  const bracket = useMemo(() => bracketOf(run), [run]);
  const round = bracket.yourRound ?? 1;
  const next = cinderellaRound(round);
  const won = run.results.length;
  return (
    <>
      <SiteHeader />
      <PageMain className="max-w-[1040px]">
        <section className="flex flex-wrap items-center gap-5 rounded-[24px] border border-amber-900/70 bg-[#151005] p-6">
          <div className="min-w-0 flex-[1_1_380px]">
            <p className="inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-amber-300">
              <Icon name="wand_stars" className="text-base" /> Cinderella · {REGIONS[bracket.region]} region
              {won > 0 ? " · your run" : ""}
            </p>
            <h1 className="mt-2 text-[34px] font-title font-extrabold tracking-tight text-white sm:text-[40px]">
              {won > 0 ? `Into the ${next.name}` : "Can the 16 seed go all the way?"}
            </h1>
            {bracket.opponent && (
              <p className="mt-1.5 text-[15px] text-neutral-300">
                Next: <OpponentLine team={bracket.opponent} /> · your {yourFacility(won).name} · one game, win or go
                home
                {best > 0 && ` · best: ${best === CINDERELLA_ROUND_COUNT ? "champion" : `${best} won`}`}
              </p>
            )}
          </div>
          <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2">
            <button
              onClick={onPlay}
              className="inline-flex min-h-[60px] items-center justify-center gap-2.5 rounded-2xl bg-amber-300 text-xl font-button font-extrabold text-neutral-950 transition hover:bg-amber-200 active:scale-[0.98]"
            >
              <Icon name="play_arrow" className="text-2xl" /> {won > 0 ? `Play the ${next.name}` : "Start a run"}
            </button>
            {onNewRun && (
              <button onClick={onNewRun} className="min-h-10 text-sm font-semibold text-neutral-400 hover:text-white">
                Start over with a new bracket
              </button>
            )}
          </div>
        </section>

        <section aria-labelledby="path-h" className="flex flex-col gap-2.5">
          <SectionLabel id="path-h">Your path</SectionLabel>
          <Ladder bracket={bracket} />
        </section>

        <section aria-labelledby="bracket-h" className={`${card} flex flex-col gap-2.5 p-[18px]`}>
          <SectionLabel id="bracket-h">The bracket</SectionLabel>
          <CinderellaBracket bracket={bracket} />
        </section>

        <section aria-labelledby="how-h" className={`${card} flex flex-col gap-2 p-[18px]`}>
          <SectionLabel id="how-h">How it works</SectionLabel>
          <p className="text-sm leading-relaxed text-neutral-300">
            Sixty-three AI GMs and you, the 16 seed. Every round is a fresh draft from a random pool with the full $
            {STARTING_BUDGET}, then one game against whoever came out of your part of the bracket: win and you advance,
            lose and you&rsquo;re out. Seeds set their CPU level and facilities, so the 1 seed is a Legend with an{" "}
            {seedFacility(1).name}. You start with {yourFacility(0).name}, and every weekend you survive, the tournament
            money and your boosters pay for an upgrade over the week off: a {WEEKEND_FACILITIES[1].name} for the Sweet
            16, an {WEEKEND_FACILITIES[2].name} for the Final Four. Win the first and the 8/9 winner is next, the
            easiest round there is. One game is where upsets live, here and across the bracket.
          </p>
        </section>
      </PageMain>
    </>
  );
}

function CinderellaInner() {
  const canPlay = useOwnedPools();
  const router = useRouter();
  const [run, setRun] = useState<SavedRun | null>(null);
  const { draft, setDraft, bid, pass, place, resume } = useModeDraft(null, undefined, GAME, { run });
  const [hub, setHub] = useState<{ run: SavedRun; resumed: boolean } | null>(null);
  const recordedRound = useRef<number | null>(null);

  const startRound = useCallback(
    (next: SavedRun) => {
      const bracket = bracketOf(next);
      const opponent = bracket.opponent;
      if (!opponent?.level) return;
      seedBrowserGame(`${next.seed}-r${bracket.yourRound}`);
      const poolId = pickRandomPool(MIN_RANDOM_POOL, canPlay);
      setDraft(createModeDraft({ category: poolId, pool: drawPool(poolId), difficulty: opponent.level }));
      setRun(next);
      setHub(null);
      recordedRound.current = null;
      window.scrollTo(0, 0);
    },
    [canPlay, setDraft],
  );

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
    if (takeGoParam()) startRound(saved ?? newRun());
    else setHub(saved ? { run: saved, resumed: true } : { run: newRun(), resumed: false });
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The bracket as it stood when this round started (your opponent, the facilities).
  const before = useMemo(() => (run ? bracketOf(run) : null), [run]);
  const round = run ? run.results.length + 1 : 0;
  const opponent = before?.opponent ?? null;
  const done = draft?.phase === "done";
  const playing = !!run && !!opponent && before?.yourRound === round;
  const series = useMemo(
    () =>
      draft && done && playing && opponent
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `cin-r${round}`, {
            winsNeeded: CINDERELLA_WINS_NEEDED,
          })
        : null,
    [draft, done, playing, opponent, round],
  );

  // Record the finished round once: a win moves the run on (or wins the title), a loss ends it.
  const [after, setAfter] = useState<SavedRun | null>(null);
  useEffect(() => {
    if (!series || !run || !draft || recordedRound.current === round) return;
    recordedRound.current = round;
    const results = [
      ...run.results,
      {
        round,
        poolId: draft.category,
        series: {
          userWins: series.userWins,
          cpuWins: series.cpuWins,
          winner: series.winner,
          userScore: series.games[0]?.userScore,
          cpuScore: series.games[0]?.cpuScore,
        },
      },
    ];
    const next = { seed: run.seed, results };
    setAfter(next);
    if (series.winner === "user") saveBest(round);
    if (series.winner === "user" && round < CINDERELLA_ROUND_COUNT) saveRun(next);
    else clearRun();
  }, [series, run, draft, round]);

  useTabTitle(
    hub
      ? hub.run.results.length > 0
        ? `Cinderella · ${cinderellaRound(hub.run.results.length + 1).name}`
        : "Cinderella"
      : run
        ? `Cinderella · ${cinderellaRound(round).name}`
        : null,
  );

  if (hub) {
    return (
      <Hub
        run={hub.run}
        onPlay={() => startRound(hub.run)}
        onNewRun={
          hub.resumed
            ? () => {
                clearRun();
                setHub({ run: newRun(), resumed: false });
              }
            : null
        }
      />
    );
  }

  if (!draft || !run || !before || !opponent?.level)
    return <CenteredMessage busy>Setting up the tournament…</CenteredMessage>;

  const stage = cinderellaRound(round);
  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={`Cinderella · ${stage.name}`}
        modeId="cinderella"
        opponent={opponent.name}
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
                  · {REGIONS[before.region]} · your {yourFacility(round - 1).name} vs their {opponent.facility.name}
                </span>
              </span>
              <span className="text-neutral-400">
                <OpponentLine team={opponent} /> ·{" "}
                <PoolLabel id={draft.category} className="inline-flex max-w-[220px] align-bottom" />
              </span>
            </div>
            <Ladder bracket={before} />
          </div>
        }
      />
    );
  }

  const bracketNow = after ? bracketOf(after) : before;
  const won = series.winner === "user";
  const champion = won && round === CINDERELLA_ROUND_COUNT;
  // Team strength as the game played it: lineup, chemistry and facilities.
  const userStrength =
    teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category) + yourFacility(round - 1).bonus;
  const cpuStrength =
    teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category) + opponent.facility.bonus;
  const labels = rulesOf(draft).slotLabels as string[];
  const next = cinderellaRound(round + 1);

  const status = (
    <div className={`${card} flex flex-col gap-3 px-4 py-3`}>
      <p className="text-center text-[15px] font-bold text-white">
        {champion ? (
          "👑 Champions. The 16 seed cut down the nets."
        ) : won && bracketNow.opponent ? (
          <>
            On to the {next.name}
            {upgradedAfter(round) && <>, and the tournament money bought you a {yourFacility(round).name}</>}:{" "}
            <OpponentLine team={bracketNow.opponent} />
          </>
        ) : (
          `Out in the ${stage.name} to ${teamLabel(opponent)}`
        )}
      </p>
      <Ladder bracket={bracketNow} />
    </div>
  );

  return (
    <ModeResults
      // Not a best-of-7 (NO_SERIES_ODDS_MODES, domain/simulation/goingIn.ts): no odds going in.
      odds={null}
      key={round}
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      recapSeries={series}
      opponent={opponent.name}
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
          difficulty={opponent.level}
          gauntletRound={round}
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
            <ResultButton onClick={() => after && startRound(after)}>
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
              startRound(newRun());
            }}
          />
        )
      }
    >
      <section aria-labelledby="bracket-h" className={`${card} flex flex-col gap-2.5 px-5 py-4`}>
        <SectionLabel id="bracket-h">{champion || !won ? "How the bracket finished" : "The bracket"}</SectionLabel>
        <CinderellaBracket key={bracketNow.rounds.length} bracket={bracketNow} />
      </section>
    </ModeResults>
  );
}
