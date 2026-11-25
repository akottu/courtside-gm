"use client";

import { IconText } from "@/components/Icon";
import { PoolLabel } from "@/components/TeamBadge";
import Icon from "@/components/Icon";
import ModeBanner from "@/components/draft/ModeBanner";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import { FullGmDraftPanel, FullGmFrontOffice } from "@/components/draft/FullGmPanels";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { rerunUrl, useGameOrigin } from "@/lib/gameOrigin";
import { useTabTitle } from "@/lib/useTabTitle";
import { XFactorProvider } from "@/components/TraitChip";
import { parseDifficulty } from "@/lib/cpu";
import { createSoloModeDraft, gameMode, isGameMode, modeStrength, XFACTOR_MODES, type GameModeId } from "@/lib/modes";
import { isValidPoolId } from "@/lib/pools";
import { pickRandomPool } from "@/lib/randomPool";
import { setSeed } from "@/lib/rng";
import { useModeDraft } from "@/lib/useModeDraft";
import { xfactorSeries } from "@/lib/xfactorSeries";

export default function CpuGamePage() {
  return (
    <Suspense fallback={null}>
      <CpuGameInner />
    </Suspense>
  );
}

/**
 * A Custom Game against the CPU with X-Factor on, in any mode: every player
 * carries a trait that may fire each game. Practice only — not saved to the
 * standings, since the traits add luck.
 */
function CpuGameInner() {
  const params = useSearchParams();
  const requestedMode = params.get("mode");
  const modeId: GameModeId = isGameMode(requestedMode) && XFACTOR_MODES.includes(requestedMode) ? requestedMode : "standard";
  const mode = gameMode(modeId);
  const difficulty = parseDifficulty(params.get("diff"), "starter");
  const { draft, setDraft, bid, pass, place, nominate } = useModeDraft(null);
  const origin = useGameOrigin();
  // The tab names the mode; X-Factor is only a setting on it.
  useTabTitle(`${mode.name} vs CPU`);
  const seedRef = useRef<string | null>(null);

  useEffect(() => {
    if (seedRef.current) return;
    seedRef.current = `xfactor-${modeId}-${Date.now()}`;
    setSeed(seedRef.current);
    const requested = params.get("category");
    const poolId = requested && isValidPoolId(requested) ? requested : pickRandomPool(mode.poolSize);
    setDraft(createSoloModeDraft(modeId, poolId, difficulty, true));
  }, [modeId, mode.poolSize, difficulty, params, setDraft]);

  const done = draft?.phase === "done";
  const series = useMemo(() => {
    if (!draft || !done || !seedRef.current) return null;
    setSeed(`${seedRef.current}:series`);
    return xfactorSeries(draft, "xf");
  }, [draft, done]);

  if (!draft) return <main className="flex min-h-screen items-center justify-center text-neutral-500">Handing out traits…</main>;

  const banner = (
    <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 px-4 py-2.5 text-center text-xs text-violet-200">
      <Icon name="star_shine" /> X-Factor is on: every player has a trait that may fire each game. Green helps, red hurts.
    </div>
  );

  if (!done || !series) {
    return (
      <XFactorProvider value={draft.xfactor}>
        <DraftBoard
          draft={draft}
          categoryName={<><IconText text={`${mode.emoji} ${mode.name} · `} /><PoolLabel id={draft.category} /><IconText text=" · ✨ X-Factor" /></>}
          onBid={bid}
          onPass={pass}
          onPlace={place}
          onNominate={modeId === "nomination" ? nominate : undefined}
          top={
            <div className="flex flex-col gap-2">
              <ModeBanner modeId={modeId} draft={draft} />
              {modeId === "full-gm" && <FullGmDraftPanel moneyLeft={draft.userBudget} />}
              {banner}
            </div>
          }
        />
      </XFactorProvider>
    );
  }

  const userStrength = modeStrength(modeId, draft.userRoster, draft.category, draft.userBudget);
  const cpuStrength = modeStrength(modeId, draft.cpuRoster, draft.category, draft.cpuBudget);
  const won = series.winner === "user";
  return (
    <XFactorProvider value={draft.xfactor}>
      <ModeResults
        draft={draft}
        series={series}
        userStrength={userStrength}
        cpuStrength={cpuStrength}
        recapSeries={series}
        resultText={won ? `YOU WIN ${series.userWins}-${series.cpuWins}!` : `CPU WINS ${series.cpuWins}-${series.userWins}`}
        status={
          <div className="flex flex-col gap-3">
            {banner}
            {modeId === "full-gm" && <FullGmFrontOffice draft={draft} opponent="CPU" />}
            <p className="text-center text-[11px] text-neutral-500">With X-Factor on, this game doesn&rsquo;t count toward standings.</p>
          </div>
        }
        actions={<ResultActions origin={origin} onRunItBack={() => (window.location.href = rerunUrl(draft.category))} />}
      />
    </XFactorProvider>
  );
}
