"use client";

import CenteredMessage from "@/components/ui/CenteredMessage";
import Icon from "@/components/ui/Icon";
import { card, SectionLabel } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useFranchiseMonth } from "@/hooks/useFranchiseMonth";
import {
  FRANCHISE_PRIZES,
  franchisePrize,
  monthLabel,
  type BracketSeries,
  type MonthResult,
} from "@/domain/modes/franchise";
import Coins from "@/components/ui/Coins";
import { COINS } from "@/domain/progression/coins";
import { useState } from "react";
import FranchisePlayoffs from "./FranchisePlayoffs";
import FranchiseSeriesDetail from "./FranchiseSeriesDetail";
import FranchiseStandings from "./FranchiseStandings";
import PrizeLine from "@/components/progression/PrizeLine";

/** A finished Franchise of the Month: the champion, the playoffs (tap a series for its games) and the final standings. */
export default function FranchiseMonthResults({ month }: { month: string }) {
  const state = useFranchiseMonth(month);
  if (state.status === "loading")
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <div className={`${card} h-40 animate-pulse`} />
        <div className={`${card} h-72 animate-pulse`} />
      </div>
    );
  if (state.status === "failed")
    return (
      <CenteredMessage title="Couldn't load that month" action={<RetryButton onClick={state.reload} />}>
        {state.error}
      </CenteredMessage>
    );
  return <Loaded result={state.data} />;
}

function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 rounded-xl border border-neutral-700 px-4 text-sm font-bold text-white hover:border-neutral-500"
    >
      Try again
    </button>
  );
}

function Loaded({ result }: { result: MonthResult }) {
  const { user } = useAuth();
  const meId = user?.id ?? null;
  // The final opens first; any series can be picked.
  const [picked, setPicked] = useState<BracketSeries | null>(null);
  const final = result.bracket.reduce<BracketSeries | null>((f, s) => (!f || s.round > f.round ? s : f), null);
  const selected = picked ?? final;
  const champ = result.standings.find((t) => t.userId === result.champion);
  const mine = meId ? result.standings.find((t) => t.userId === meId) : undefined;
  const myPrize = mine && !mine.bot ? franchisePrize(mine.userId, result.bracket, result.champion) : 0;

  return (
    <div className="flex flex-col gap-4">
      <section className={`${card} flex flex-col gap-1 border-brand-700 bg-brand-tint p-4 sm:p-5`}>
        <p className="text-2xs font-bold uppercase tracking-[0.14em] text-brand-400">
          {monthLabel(result.month)} · final
        </p>
        <p className="flex items-center gap-2 text-2xl font-extrabold text-white">
          <Icon name="trophy" className="text-brand-400" />
          {champ ? `${champ.name} won the title` : "No champion"}
        </p>
        <p className="text-sm text-neutral-300">
          {result.standings.length} teams
          {champ && !champ.bot && (
            <>
              {" "}
              · the champion took <Coins amount={COINS.FRANCHISE_CHAMPION} />
            </>
          )}
          {mine && ` · you finished #${mine.rank}${mine.userId === result.champion ? " and won it all" : ""}`}
          {mine && myPrize > 0 && (
            <>
              {" "}
              · you won <Coins amount={myPrize} />
            </>
          )}
        </p>
      </section>

      {result.bracket.length > 0 && (
        <section aria-labelledby="po-h" className={`${card} flex flex-col gap-3 p-4 sm:p-5`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <SectionLabel id="po-h">Playoffs</SectionLabel>
            <p className="text-xs text-neutral-400">Tap a series to see every game and both rosters.</p>
          </div>
          <FranchisePlayoffs result={result} meId={meId} selected={selected} onSelect={setPicked} />
          {selected && <FranchiseSeriesDetail result={result} series={selected} />}
        </section>
      )}

      <section aria-labelledby="fs-h" className={`${card} flex flex-col gap-2 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <SectionLabel id="fs-h">Final standings</SectionLabel>
          <p className="text-xs text-neutral-400">Team score when the month ended. Tap a team for its roster.</p>
        </div>
        <PrizeLine prizes={FRANCHISE_PRIZES} when="paid" note="By playoff finish. AI GMs don't collect." />
        <FranchiseStandings result={result} meId={meId} />
      </section>
    </div>
  );
}
