"use client";

import { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { parseDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { rerunUrl, useGameOrigin } from "@/hooks/gameOrigin";
import ModeSaveIndicator from "@/components/results/ModeSaveIndicator";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { cpuActionFor, createModeDraft, resolveRound, rulesOf, type DraftState } from "@/domain/draft/draft";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { drawPool, isValidPoolId } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { random, seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { FALLING_COUNT_MS, FALLING_COUNTDOWN, FALLING_TICK_MS, fallingOpenPrice } from "@/domain/modes/fallingPrice";
import { useModeDraft } from "@/hooks/useModeDraft";
import { useModeWeekRun } from "@/hooks/useModeOfTheWeek";
import PageSkeleton from "@/components/ui/PageSkeleton";
import NewGamePerUrl from "@/components/draft/NewGamePerUrl";
import CenteredMessage from "@/components/ui/CenteredMessage";

const DEFAULT_DIFFICULTY: CpuDifficulty = "starter";

export default function FallingPricePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewGamePerUrl>
        <FallingPriceInner />
      </NewGamePerUrl>
    </Suspense>
  );
}

// The clock's numbers, shared with head-to-head (src/domain/modes/fallingPrice).
const TICK_MS = FALLING_TICK_MS;
const COUNTDOWN = FALLING_COUNTDOWN;
const COUNT_MS = FALLING_COUNT_MS;

/**
 * Falling Price: the standard 5-man, $25 draft as a live Dutch auction. Each
 * player is shown with a 3-2-1 countdown (grab him then and he's yours at the
 * opening price, before the CPU can move); then the price drops $1 a tick, and the first GM to grab him
 * pays the price on the clock. The CPU grabs once the price reaches what he's
 * worth to it, after a short reaction, so you can beat it to a player by
 * grabbing a dollar sooner. If nobody grabs him by $0 he goes to the back
 * (the second time, a coin flip).
 */
function FallingPriceInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Custom games vs a CPU pass ?category= and ?diff=; random and Starter otherwise.
  // Mode of the Week (?week=): its pool, CPU level and seed, the same for everyone.
  const modeWeek = useModeWeekRun("falling-price");
  const week = modeWeek?.week ?? null;
  const DIFFICULTY = week?.cpu ?? parseDifficulty(params.get("diff"), DEFAULT_DIFFICULTY);
  const { draft, setDraft, bid, pass, place } = useModeDraft(null);
  const origin = useGameOrigin();
  const initRef = useRef(false);

  // Set up after mount so the server render and the first client render agree.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    seedBrowserGame(week?.seed ?? `falling-price-${Date.now()}`);
    const requested = week?.pool ?? params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool();
    setDraft(
      createModeDraft({ category: poolId, pool: drawPool(poolId), difficulty: DIFFICULTY, mode: "falling-price" }),
    );
  }, [week, setDraft, params, DIFFICULTY]);

  const done = draft?.phase === "done";
  const series = useMemo(
    () =>
      draft && done
        ? simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `falling-price-${draft.category}`)
        : null,
    [draft, done],
  );

  if (!draft) {
    return (
      <CenteredMessage busy fullScreen>
        Setting up the auction…
      </CenteredMessage>
    );
  }

  const banner = (
    <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-2.5 text-center text-xs text-amber-200">
      <Icon name="hourglass_bottom" /> The price drops $1 at a time. Grab a player first and he&rsquo;s yours at that
      price. Wait too long and the CPU takes him.
    </div>
  );

  if (!done || !series) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="⌛ Falling Price · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={bid}
        onPass={pass}
        onPlace={place}
        top={banner}
        bidControls={<FallingClock draft={draft} setDraft={setDraft} />}
      />
    );
  }

  const userStrength = teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category);
  const cpuStrength = teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category);
  const labels = rulesOf(draft).slotLabels as string[];
  const won = series.winner === "user";

  return (
    <ModeResults
      draft={draft}
      series={series}
      userStrength={userStrength}
      cpuStrength={cpuStrength}
      recapSeries={series}
      resultText={
        won ? `YOU WIN ${series.userWins}-${series.cpuWins}!` : `CPU WINS ${series.cpuWins}-${series.userWins}`
      }
      status={banner}
      save={
        <ModeSaveIndicator
          modeWeek={modeWeek}
          difficulty={DIFFICULTY}
          params={{
            mode: "falling-price",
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
        <ResultActions
          origin={origin}
          onRunItBack={() => router.push(rerunUrl(draft.category))}
          onNewPool={() => router.push(rerunUrl(null))}
        />
      }
    />
  );
}

/**
 * The ticking price for the player up now, and the Grab button. Resolves the
 * round on the shared engine as a one-sided bid: whoever grabs bids the price
 * on the clock and the other side passes.
 */
function FallingClock({
  draft,
  setDraft,
}: {
  draft: DraftState;
  setDraft: React.Dispatch<React.SetStateAction<DraftState | null>>;
}) {
  const player = draft.currentPlayer;
  const round = draft.history.length;
  const start = fallingOpenPrice(draft.userBudget, draft.cpuBudget);
  const [price, setPrice] = useState(start);
  // The countdown before the price starts to fall (0 once it's falling).
  const [count, setCount] = useState(COUNTDOWN);
  const [cpuWatching, setCpuWatching] = useState(false);
  const settled = useRef(false);

  // What the player is worth to the CPU: it grabs once the price is there.
  const cpuLimit = useMemo(() => {
    const a = cpuActionFor(draft);
    return a.passed ? -1 : Math.min(a.amount, draft.cpuBudget);
    // Only when a new player comes up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player?.id, round]);

  // New player: reset the clock.
  useEffect(() => {
    settled.current = false;
    setPrice(start);
    setCount(COUNTDOWN);
    setCpuWatching(false);
  }, [player?.id, round, start]);

  const finish = useCallback(
    (who: "user" | "cpu" | "nobody", at: number) => {
      if (settled.current) return;
      settled.current = true;
      const grab = { passed: false as const, amount: at };
      const pass = { passed: true as const };
      setDraft((d) => {
        if (!d || d.phase !== "bidding" || d.history.length !== round) return d;
        return resolveRound(d, who === "user" ? grab : pass, who === "cpu" ? grab : pass);
      });
    },
    [round, setDraft],
  );

  // 3, 2, 1: time to size him up. Grabbing now takes him at the opening price.
  useEffect(() => {
    if (!player || settled.current || count <= 0) return;
    const t = setTimeout(() => setCount(count - 1), COUNT_MS);
    return () => clearTimeout(t);
  }, [count, player]);

  // Tick down; at $0 with nobody in, the player goes back.
  useEffect(() => {
    if (!player || settled.current || count > 0) return;
    const t = setTimeout(() => {
      if (price > 0) setPrice(price - 1);
      else finish("nobody", 0);
    }, TICK_MS);
    return () => clearTimeout(t);
  }, [price, player, finish, count]);

  // The CPU grabs once the price reaches its limit, after a short reaction.
  useEffect(() => {
    if (!player || settled.current || count > 0 || cpuLimit < 0 || price > cpuLimit) return;
    setCpuWatching(true);
    const reaction = 220 + Math.round(random(`falling-react:${player.id}:${round}`) * 380);
    const t = setTimeout(() => finish("cpu", price), reaction);
    return () => clearTimeout(t);
  }, [price, cpuLimit, player, round, finish, count]);

  const canGrab = price <= draft.userBudget;
  const grab = useCallback(() => {
    if (canGrab) finish("user", price);
  }, [canGrab, finish, price]);

  // Space or Enter grabs.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        grab();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [grab]);

  if (!player) return null;
  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-neutral-400">{count > 0 ? "Opens at" : "Price now"}</span>
        <span className="font-mono text-5xl font-extrabold text-brand-400" aria-live="polite">
          ${price}
        </span>
      </div>
      {count > 0 && (
        <div className="flex items-center justify-center gap-3" aria-live="assertive">
          {Array.from({ length: COUNTDOWN }, (_, i) => COUNTDOWN - i).map((n) => (
            <span
              key={n}
              className={`flex h-11 w-11 items-center justify-center rounded-full border-2 font-mono text-xl font-extrabold transition ${
                n === count
                  ? "scale-110 border-amber-400 bg-amber-400/15 text-white"
                  : n > count
                    ? "border-neutral-800 text-neutral-700"
                    : "border-neutral-700 text-neutral-500"
              }`}
            >
              {n}
            </span>
          ))}
        </div>
      )}
      <div className="h-2 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
        <div
          className="h-full rounded-full bg-amber-400 transition-all duration-700 ease-linear"
          style={{ width: `${start > 0 ? (price / start) * 100 : 0}%` }}
        />
      </div>
      <button
        onClick={grab}
        disabled={!canGrab}
        className="min-h-14 rounded-[14px] bg-brand-500 text-lg font-extrabold text-neutral-950 transition hover:bg-brand-400 active:scale-[0.98] disabled:opacity-40"
      >
        {canGrab ? `Grab him for $${price}` : `You have $${draft.userBudget}: wait for it`}
      </button>
      <p className="text-center text-xs text-neutral-500">
        {count > 0
          ? "Grab him before the count runs out and he's yours at the top price · Space to grab"
          : cpuWatching
            ? "The CPU is reaching for him…"
            : "Drops $1 a tick · Space to grab · nobody by $0 sends him back"}
      </p>
    </div>
  );
}
