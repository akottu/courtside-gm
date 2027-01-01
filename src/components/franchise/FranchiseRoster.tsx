import type { ReactNode } from "react";
import PlayerCard from "@/components/draft/PlayerCard";
import SeatCard from "@/components/draft/SeatCard";
import SeatCourt from "@/components/draft/SeatCourt";
import BenchGrid from "@/components/draft/BenchGrid";
import { Bench } from "@/components/ui/CourtFloor";
import { designateStars, GM_POSITIONS, gmImpact, gmPenalty, seatGm } from "@/domain/modes/fullGm";
import { gmImpactNote } from "@/components/draft/gmImpactNote";
import { chemistryBonuses } from "@/domain/draft/chemistry";
import AdjustmentGap from "./AdjustmentGap";
import { coachById, liftedSeats, type FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import FranchiseCoachRow from "./FranchiseCoachRow";
import CoachCard from "./CoachCard";
import { fillerRating, type FranchisePlayerView } from "@/domain/modes/franchise";
import type { Player } from "@/domain/types";
import { COACH, playerAdjustments } from "@/domain/draft/adjustments";

/** A Franchise player as a full Player (the fields the roster math reads). */
export const asFranchisePlayer = (p: FranchisePlayerView): Player =>
  ({ ...p, accolades: [], categories: [] }) as unknown as Player;

/**
 * A 13-man Franchise roster as the lineup it will actually play: every claim
 * re-seats it in its best spots (src/domain/modes/fullGm seatGm), shown with
 * the same cards as a game's final lineups, each spot with its weight in the
 * power (the Star ⭐ ×2, Co-Stars 🌟 ×1.5) and what was paid for each
 * player; open spots play as minimum contracts. The head coach, the 14th
 * spot, heads the list, above the point guard.
 */
/** The starters (the home card shows only them and the coach). */
const STARTERS = 5;
/**
 * The home card's court floor. Side by side (md up) it's short enough that the coach's card and the court together
 * are as tall as the five-place standings board beside them (316px); stacked on a phone it's the usual half court.
 */
const HOME_COURT_FLOOR = "aspect-[50/47] md:aspect-auto md:h-[180px]";
/** Rows in the first of the two columns: the coach when he's shown, the starters and the 6th man (7 of the 14). */
const FIRST_COLUMN = STARTERS + 1;

export default function FranchiseRoster({
  players,
  paid,
  coach,
  month,
  oneColumn = false,
  startersOnly = false,
  coachEmpty,
  court,
}: {
  players: Player[];
  paid: Pick<FranchisePlayerView, "id" | "paid">[];
  /** The head coach, shown above the point guard; the spots his style lifts say so. Undefined: no coach row. */
  coach?: FranchiseCoachView | null;
  /** All 13 spots in one column, for a roster shown beside another. */
  oneColumn?: boolean;
  /** The Franchise month ("2027-01"), for what an open spot plays as. */
  month?: string;
  /** Only the five starters and the coach, in one column (the home card). */
  startersOnly?: boolean;
  /** What an empty coach's spot says (FranchiseCoachRow's default: hire one off the board). */
  coachEmpty?: string;
  /**
   * The GM's court (wornCourt): the starters play on it and everyone else sits on the bench
   * under it, the head coach at its head, as on their profile's Franchise team.
   */
  court?: string;
}) {
  const seated = seatGm(players);
  const stars = designateStars(seated);
  const hired = coachById(coach?.id);
  const lifted = new Set(hired ? liftedSeats(hired.style, seated) : []);
  // Chemistry as the score counts it: his coach counts as one more teammate of the players from his team.
  const chem = chemistryBonuses(seated, undefined, hired?.team);
  // The home card's starters leave out the adjustments column (out of position, chemistry, the coach's lift).
  const adjustments = !startersOnly;
  const cost = new Map(paid.map((p) => [p.id, p.paid ?? 0]));
  // Each spot's weight in the power, as on a Full GM result: the Star ×2, Co-Stars ×1.5.
  const impactNote = (i: number) => gmImpactNote(i, stars);
  const spot = (i: number) => {
    const e = seated[i];
    return (
      <li key={e ? e.player.id : `open-${i}`} className="min-w-0">
        {e ? (
          <PlayerCard
            player={e.player}
            showRating
            yourBid={cost.get(e.player.id) ?? 0}
            slotIndex={i}
            positionLabel={GM_POSITIONS[i]}
            penalty={gmPenalty(e.player.positions, i)}
            note={impactNote(i)}
            chemistryBonus={chem[i]}
            extraAdjustments={lifted.has(i) && coach ? [{ label: COACH, amount: coach.boost }] : undefined}
            adjustments={adjustments}
            size="row"
          />
        ) : (
          <div className="flex h-full min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-dashed border-neutral-800 px-1.5 text-xs">
            <span className="w-6 shrink-0 text-center text-3xs font-bold text-neutral-600">{GM_POSITIONS[i]}</span>
            <span className="min-w-0 flex-1 truncate italic text-neutral-600">Open · minimum contract</span>
            <span className="font-num text-2xs text-neutral-600">×{+gmImpact(i, stars).multiplier.toFixed(2)}</span>
            <span className="flex shrink-0 items-center gap-1 sm:gap-2.5">
              <span className="w-7 text-right font-num text-[13px] font-extrabold text-neutral-600 sm:w-8 sm:text-sm">
                {fillerRating(month)}
              </span>
              {adjustments && <AdjustmentGap />}
            </span>
          </div>
        )}
      </li>
    );
  };
  const coachRow =
    coach !== undefined ? (
      <li key="coach" className="min-w-0 md:col-span-2">
        <FranchiseCoachRow coach={coach} empty={coachEmpty} columns={adjustments} chemistry={adjustments} />
      </li>
    ) : null;
  // On a court: the five starters standing at their spots as cards (SeatCard), and on its bench (under it on a
  // phone, beside it on a wide screen, so the court stays a sensible size) the coach's card (on its side) over the other eight as
  // cards too, two rows of four; a tap on a card opens his full card (his weight, his honours).
  // The home card's starters on a court: the head coach's card, then the five on a floor short enough that the two
  // together are as tall as the standings board beside them (HOME_COURT_FLOOR); the cards shrink to fit it.
  if (court && startersOnly) {
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        {coach !== undefined && <CoachCard coach={coach} empty={coachEmpty} chemistry={false} />}
        <SeatCourt
          court={court}
          floorClass={HOME_COURT_FLOOR}
          labels={GM_POSITIONS.slice(0, STARTERS)}
          seats={seated.slice(0, STARTERS).map((e, i) => (
            <SeatCard
              key={e ? e.player.id : `open-${i}`}
              entry={e ? { player: e.player, paid: cost.get(e.player.id) ?? 0 } : null}
              label={GM_POSITIONS[i]}
              index={i}
              adjustments={[]}
              note={impactNote(i)}
            />
          ))}
        />
      </div>
    );
  }
  if (court && !startersOnly) {
    return (
      <div className="grid min-w-0 grid-cols-1 gap-x-3 md:grid-cols-2 md:items-start">
        <SeatCourt
          court={court}
          labels={GM_POSITIONS.slice(0, STARTERS)}
          seats={seated.slice(0, STARTERS).map((e, i) => (
            <SeatCard
              key={e ? e.player.id : `open-${i}`}
              entry={e ? { player: e.player, paid: cost.get(e.player.id) ?? 0 } : null}
              label={GM_POSITIONS[i]}
              index={i}
              adjustments={
                e
                  ? playerAdjustments({
                      penalty: gmPenalty(e.player.positions, i),
                      chemistry: chem[i],
                      extra: lifted.has(i) && coach ? [{ label: COACH, amount: coach.boost }] : [],
                    })
                  : []
              }
              note={impactNote(i)}
            />
          ))}
        />
        <Bench court={court} className="flex flex-col gap-1.5 md:-mt-3">
          {coach !== undefined && (
            <div className="px-1.5 pt-2">
              <CoachCard coach={coach} empty={coachEmpty} chemistry={adjustments} />
            </div>
          )}
          <BenchGrid>
            {seated.slice(STARTERS).map((e, k) => {
              const i = STARTERS + k;
              return (
                <SeatCard
                  key={e ? e.player.id : `open-${i}`}
                  fill
                  entry={e ? { player: e.player, paid: cost.get(e.player.id) ?? 0 } : null}
                  label={GM_POSITIONS[i]}
                  index={i}
                  adjustments={
                    e
                      ? playerAdjustments({
                          penalty: gmPenalty(e.player.positions, i),
                          chemistry: chem[i],
                          extra: lifted.has(i) && coach ? [{ label: COACH, amount: coach.boost }] : [],
                        })
                      : []
                  }
                  note={impactNote(i)}
                />
              );
            })}
          </BenchGrid>
        </Bench>
      </div>
    );
  }
  // The 14 rows: the head coach, the five starters, then the bench.
  const rows: ReactNode[] = (startersOnly ? seated.slice(0, STARTERS) : seated).map((_, i) => spot(i));
  if (coachRow) rows.unshift(coachRow);
  // Two columns on wide screens: coach, starters and 6th man (seven rows each with a coach), then the rest.
  const split = FIRST_COLUMN + (coach !== undefined ? 1 : 0);
  return (
    <div
      className={`grid min-w-0 grid-cols-1 gap-1.5 md:items-start ${oneColumn || startersOnly ? "" : "md:grid-cols-2"}`}
    >
      <ul className="flex min-w-0 flex-col gap-1.5">{rows.slice(0, split)}</ul>
      <ul className="flex min-w-0 flex-col gap-1.5">{rows.slice(split)}</ul>
    </div>
  );
}
