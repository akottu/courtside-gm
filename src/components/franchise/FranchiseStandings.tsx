"use client";

import Avatar from "@/components/ui/Avatar";
import Icon from "@/components/ui/Icon";
import { facilityFor } from "@/domain/modes/fullGm";
import { FRANCHISE_PLAYOFF_TEAMS, franchisePrize, type MonthResult } from "@/domain/modes/franchise";
import Coins from "@/components/ui/Coins";
import { useState } from "react";
import FranchiseRoster, { asFranchisePlayer } from "./FranchiseRoster";

/** A finished month's final standings; tap a team to see the roster it ended the month with. */
export default function FranchiseStandings({ result, meId }: { result: MonthResult; meId: string | null }) {
  const [open, setOpen] = useState<string | null>(null);
  // What each team won (AI GMs don't collect).
  const prizeOf = (t: MonthResult["standings"][number]) =>
    t.bot ? 0 : franchisePrize(t.userId, result.bracket, result.champion);
  return (
    <ol className="flex flex-col">
      {result.standings.map((t) => {
        const isOpen = open === t.userId;
        return (
          <li key={t.userId} className="border-b border-neutral-900 last:border-0">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : t.userId)}
              aria-expanded={isOpen}
              className={`flex min-h-12 w-full items-center gap-3 py-2 text-left ${t.userId === meId ? "text-brand-300" : "text-white"}`}
            >
              <span
                className={`w-7 text-right font-mono text-sm ${t.rank <= FRANCHISE_PLAYOFF_TEAMS ? "font-bold text-brand-400" : "text-neutral-500"}`}
              >
                {t.rank}
              </span>
              <Avatar name={t.name} url={t.avatar ?? null} size={28} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {t.name}
                {t.userId === result.champion && <Icon name="trophy" className="ml-1.5 text-brand-400" />}
              </span>
              {typeof t.money === "number" && (
                <span className="text-right text-xs text-neutral-400">
                  <span className="hidden sm:inline">{t.roster?.length ?? 0} of 13 · </span>
                  <span className="font-mono">${t.money}</span>
                  <span className="hidden sm:inline"> left</span>
                </span>
              )}
              <span className="w-14 text-right font-mono text-sm font-bold">{t.score.toFixed(1)}</span>
              <span className="w-14 text-right text-xs">
                {prizeOf(t) > 0 ? <Coins amount={prizeOf(t)} /> : <span className="text-neutral-600">–</span>}
              </span>
              <Icon name={isOpen ? "keyboard_arrow_up" : "keyboard_arrow_down"} className="text-neutral-500" />
            </button>
            {isOpen && (
              <div className="flex flex-col gap-2 pb-3 pl-10">
                {typeof t.money === "number" && (
                  <p className="text-xs text-neutral-400">
                    ${t.spent ?? 0} spent · ${t.money} left · {facilityFor(t.money).name}
                    {facilityFor(t.money).bonus > 0 && ` (+${facilityFor(t.money).bonus})`}
                  </p>
                )}
                {t.roster ? (
                  t.roster.length === 0 ? (
                    <p className="text-xs text-neutral-500">No signings.</p>
                  ) : (
                    <FranchiseRoster players={t.roster.map(asFranchisePlayer)} paid={t.roster} />
                  )
                ) : (
                  <p className="text-xs text-neutral-500">This roster wasn&rsquo;t kept for this month.</p>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
