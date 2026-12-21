"use client";

import { useState } from "react";
import Link from "next/link";

/** One team in a bracket series. */
export interface BracketSide {
  seed: number;
  name: string;
  /** Series games won; null before it's played. */
  wins: number | null;
  won: boolean;
  me: boolean;
  /** Team strength, shown green for the favorite and red for the underdog. */
  rating?: number;
  favorite?: boolean;
  /** A profile link for the name (only when the card itself isn't a button). */
  href?: string;
}

/** One series; `b` is null for a bye. */
export interface BracketMatch {
  a: BracketSide;
  b: BracketSide | null;
}

export interface BracketViewProps {
  /** Every round's series, in bracket order: series i of a round is fed by 2i and 2i + 1 of the one before. */
  rounds: BracketMatch[][];
  /** The series being shown, if any. */
  selected?: { round: number; index: number } | null;
  /** Makes every series a button. */
  onSelect?: (round: number, index: number) => void;
}

/** A round's name: in full over a desktop column, short on a phone's tab so every tab fits the same width. */
export const roundLabel = (total: number, ri: number, short = false) =>
  total - ri === 1
    ? "Final"
    : total - ri === 2
      ? short
        ? "Semis"
        : "Semifinals"
      : total - ri === 3
        ? short
          ? "Quarters"
          : "Quarterfinals"
        : `${short ? "Rd" : "Round"} of ${2 ** (total - ri)}`;

function TeamRow({ side, plain }: { side: BracketSide; plain: boolean }) {
  const nameCls = `min-w-0 flex-1 truncate text-left text-sm font-semibold ${
    side.me ? "text-brand-300" : side.won ? "text-white" : "text-neutral-500"
  }`;
  return (
    <div className={`flex items-center gap-1.5 px-3 py-1.5 ${side.won ? "bg-brand-500/10" : ""}`}>
      <span className="w-5 shrink-0 text-center font-mono text-3xs font-bold text-neutral-600">{side.seed}</span>
      {plain || !side.href ? (
        <span className={nameCls}>{side.name}</span>
      ) : (
        <Link href={side.href} className={`${nameCls} transition hover:text-brand-300`}>
          {side.name}
        </Link>
      )}
      {side.rating !== undefined && (
        <span
          className={`shrink-0 font-mono text-3xs font-bold ${side.favorite ? "text-emerald-400" : "text-red-400/60"}`}
        >
          {side.rating.toFixed(1)}
        </span>
      )}
      {side.wins !== null && (
        <span className={`shrink-0 font-mono text-sm font-bold ${side.won ? "text-brand-400" : "text-neutral-600"}`}>
          {side.wins}
        </span>
      )}
    </div>
  );
}

function MatchupCard({
  match,
  isSelected,
  onSelect,
}: {
  match: BracketMatch;
  isSelected: boolean;
  onSelect?: () => void;
}) {
  const clickable = !!onSelect && match.b !== null;
  const mine = match.a.me || !!match.b?.me;
  const cls = `block w-full overflow-hidden rounded-lg border bg-neutral-900/70 text-left transition ${
    isSelected ? "border-brand-400 ring-2 ring-brand-400/40" : mine ? "border-brand-500/60" : "border-neutral-800"
  } ${clickable ? "cursor-pointer hover:border-neutral-500" : ""}`;
  const body = (
    <>
      <TeamRow side={match.a} plain={clickable} />
      <div className="h-px bg-neutral-800" />
      {match.b ? (
        <TeamRow side={match.b} plain={clickable} />
      ) : (
        <div className="px-3 py-1.5">
          <span className="text-sm text-neutral-700">— bye —</span>
        </div>
      )}
    </>
  );
  return clickable ? (
    <button type="button" onClick={onSelect} aria-pressed={isSelected} className={cls}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

const CARD_H = 72;
const GAP = 12;
const COL_W = 220;
const COL_GAP = 56;
const LABEL_H = 24;

/** Wide screens: rounds side by side, each series centered between the two that feed it, joined by lines. */
function DesktopBracket({ rounds, selected, onSelect }: BracketViewProps) {
  const total = rounds.length;
  const totalH = rounds[0].length * (CARD_H + GAP) - GAP;
  const center = (ri: number, mi: number) => (totalH / rounds[ri].length) * (mi + 0.5);
  return (
    <div className="relative mx-auto flex w-fit items-start" style={{ minHeight: totalH + LABEL_H }}>
      {rounds.map((round, ri) => (
        <div
          key={ri}
          className="relative flex flex-col"
          style={{ width: COL_W, marginRight: ri < total - 1 ? COL_GAP : 0 }}
        >
          <p
            className="text-center text-3xs font-bold uppercase tracking-widest text-neutral-500"
            style={{ height: LABEL_H }}
          >
            {roundLabel(total, ri)}
          </p>
          <div className="relative" style={{ height: totalH }}>
            {round.map((m, mi) => (
              <div key={mi} className="absolute left-0 right-0" style={{ top: center(ri, mi) - CARD_H / 2 }}>
                <MatchupCard
                  match={m}
                  isSelected={selected?.round === ri && selected?.index === mi}
                  onSelect={onSelect ? () => onSelect(ri, mi) : undefined}
                />
              </div>
            ))}
          </div>
          {ri < total - 1 && (
            <svg
              aria-hidden
              className="pointer-events-none absolute top-0"
              style={{ left: COL_W, width: COL_GAP, height: totalH + LABEL_H }}
            >
              {rounds[ri + 1].map((_, ni) => {
                const y0 = center(ri, ni * 2) + LABEL_H;
                const y1 = center(ri, ni * 2 + 1) + LABEL_H;
                const yNext = center(ri + 1, ni) + LABEL_H;
                const mid = COL_GAP / 2;
                return (
                  <g key={ni} fill="none" stroke="#404040" strokeWidth={1.5}>
                    <line x1={0} y1={y0} x2={mid} y2={y0} />
                    <line x1={0} y1={y1} x2={mid} y2={y1} />
                    <line x1={mid} y1={y0} x2={mid} y2={y1} />
                    <line x1={mid} y1={yNext} x2={COL_GAP} y2={yNext} />
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}

/** A phone: one round at a time, picked with tabs. */
function MobileBracket({ rounds, selected, onSelect }: BracketViewProps) {
  const total = rounds.length;
  const [active, setActive] = useState(selected?.round ?? total - 1);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/60">
        {rounds.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setActive(i)}
            // Every tab the same width (basis 0), whatever its name.
            className={`min-w-0 flex-1 basis-0 truncate px-1 py-2.5 text-center text-2xs font-bold uppercase tracking-wider transition ${
              i === active
                ? "border-b-2 border-brand-500 bg-brand-500/15 text-brand-400"
                : "text-neutral-500 hover:text-neutral-300"
            }`}
          >
            {roundLabel(total, i, true)}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        {rounds[active].map((m, j) => (
          <MatchupCard
            key={j}
            match={m}
            isSelected={selected?.round === active && selected?.index === j}
            onSelect={onSelect ? () => onSelect(active, j) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * A playoff bracket: horizontal with connector lines on wide screens, one
 * round at a time on a phone. Playoff Run and Franchise of the Month both draw
 * theirs with it.
 */
export default function BracketView(props: BracketViewProps) {
  if (props.rounds.length === 0) return null;
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <DesktopBracket {...props} />
      </div>
      <div className="md:hidden">
        <MobileBracket {...props} />
      </div>
    </>
  );
}
