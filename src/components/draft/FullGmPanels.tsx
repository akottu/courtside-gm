"use client";

import Icon, { IconText } from "@/components/ui/Icon";
import { FACILITY_TIERS, designateStars, facilityFor, type StarDesignation } from "@/domain/modes/fullGm";
import type { DraftState } from "@/domain/draft/draft";
import type { Roster } from "@/domain/types";

/**
 * Full GM's own panels, shared by the single-player page and head-to-head
 * matches: the rules and facilities meter above the draft, and the
 * front-office card (stars, co-stars, facilities) on the results.
 */

/** A labelled line in the results' front-office card. */
function OfficeRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[9px] font-bold uppercase tracking-widest text-neutral-600">{label}</p>
      <div className="mt-0.5 text-[13px] leading-snug text-neutral-200">{children}</div>
    </div>
  );
}

/** One side of the results' front-office card: stars and facilities. */
function FrontOffice({
  title,
  accent,
  roster,
  stars,
  moneyLeft,
}: {
  title: string;
  accent: string;
  roster: Roster;
  stars: StarDesignation;
  moneyLeft: number;
}) {
  const star = roster[stars.starIndex]?.player.name;
  const coStars = stars.coStarIndices.map((i) => roster[i]?.player.name).filter(Boolean) as string[];
  const facility = facilityFor(moneyLeft);
  return (
    <div className="flex min-w-0 flex-col gap-2.5 px-3 py-3 sm:px-5">
      <p className={`text-[10px] font-bold uppercase tracking-widest ${accent}`}>{title}</p>
      <OfficeRow label="Star · ×2">
        <span className="font-semibold text-white">
          <Icon name="star" className="text-amber-400" /> {star ?? "—"}
        </span>
      </OfficeRow>
      <OfficeRow label="Co-Stars · ×1.5">
        {coStars.length
          ? coStars.map((n) => (
              <p key={n} className="truncate">
                <Icon name="kid_star" className="text-amber-300" /> {n}
              </p>
            ))
          : "—"}
      </OfficeRow>
      <OfficeRow label="Facilities">
        {facility.bonus > 0 ? (
          <span className="font-semibold text-violet-400">
            {facility.name} +{facility.bonus}
          </span>
        ) : (
          <span className="text-neutral-500">None</span>
        )}
        <span className="ml-1.5 text-[11px] text-neutral-500">${moneyLeft} left</span>
      </OfficeRow>
    </div>
  );
}

const WEIGHT_CHIPS = ["Starters ×1", "6th ×0.8", "7th ×0.6", "8th ×0.4", "9th–10th ×0.2", "11th–13th ×0.1"];

/** The three rules of Full GM, as tiles above the draft board. */
function RuleTiles() {
  const tiles = [
    { big: "13", small: "players, $100 each" },
    { big: "×1 → ×0.1", small: "starters down to the deep bench" },
    { big: "⭐ ×2", small: "your best player; next two 🌟 ×1.5" },
  ];
  return (
    <div className="grid grid-cols-3 divide-x divide-violet-400/15">
      {tiles.map((t) => (
        <div key={t.small} className="px-2 py-2.5 text-center">
          <p className="font-mono text-sm font-bold text-violet-200 sm:text-base">
            <IconText text={t.big} />
          </p>
          <p className="mt-0.5 text-[10px] leading-tight text-neutral-500 sm:text-[11px]">
            <IconText text={t.small} />
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * Facilities as a meter: five tiers in one bar, filled up to what the money
 * you have left buys right now ("if you stopped spending now").
 */
function FacilitiesMeter({ moneyLeft }: { moneyLeft: number }) {
  const current = facilityFor(moneyLeft);
  const tiers = FACILITY_TIERS.slice(1);
  return (
    <div className="px-3 py-3 sm:px-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white">
            <Icon name="stadium" /> Facilities
          </p>
          <p className="text-[10px] text-neutral-500 sm:text-[11px]">
            Money you don&apos;t spend boosts your whole team
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            current.bonus > 0
              ? "border-violet-400/40 bg-violet-400/10 text-violet-300"
              : "border-neutral-700 text-neutral-500"
          }`}
        >
          {current.bonus > 0 ? `${current.name} +${current.bonus}` : "None yet"}
        </span>
      </div>
      <div className="mt-2.5 grid grid-cols-5 gap-1">
        {tiers.map((t) => {
          const lit = moneyLeft >= t.min;
          return (
            <div key={t.name} title={t.name} className="text-center">
              <div className={`h-1.5 rounded-full ${lit ? "bg-violet-400" : "bg-neutral-800"}`} />
              <p
                className={`mt-1 font-mono text-[11px] font-bold ${t === current ? "text-violet-300" : lit ? "text-violet-400/60" : "text-neutral-600"}`}
              >
                +{t.bonus}
              </p>
              <p className="text-[9px] text-neutral-600">${t.min}+ left</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Above the draft board: the rules, and the facilities your unspent money buys right now. */
export function FullGmDraftPanel({ moneyLeft }: { moneyLeft: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-violet-400/20 bg-violet-400/[0.03]">
      <RuleTiles />
      <div className="border-t border-violet-400/15">
        <FacilitiesMeter moneyLeft={moneyLeft} />
      </div>
    </div>
  );
}

/** On the results: both front offices (Star, Co-Stars, facilities) and the slot weights. */
export function FullGmFrontOffice({ draft, opponent }: { draft: DraftState; opponent: string }) {
  const stars = { user: designateStars(draft.userRoster), cpu: designateStars(draft.cpuRoster) };
  return (
    <div className="overflow-hidden rounded-2xl border border-violet-400/20 bg-violet-400/[0.03]">
      <div className="grid grid-cols-2 divide-x divide-violet-400/15">
        <FrontOffice
          title="Your front office"
          accent="text-amber-400"
          roster={draft.userRoster}
          stars={stars.user}
          moneyLeft={draft.userBudget}
        />
        <FrontOffice
          title={`${opponent}'s front office`}
          accent="text-neutral-400"
          roster={draft.cpuRoster}
          stars={stars.cpu}
          moneyLeft={draft.cpuBudget}
        />
      </div>
      <div className="flex flex-wrap justify-center gap-1 border-t border-violet-400/15 px-3 py-2">
        {WEIGHT_CHIPS.map((c) => (
          <span key={c} className="rounded-md bg-neutral-900 px-1.5 py-0.5 font-mono text-[10px] text-neutral-500">
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}
