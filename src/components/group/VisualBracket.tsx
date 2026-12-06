"use client";

import BracketView, { type BracketSide } from "@/components/results/BracketView";
import type { GroupResults, GroupState } from "@/domain/pvp/groupDraft";

interface VisualBracketProps {
  results: GroupResults;
  state: GroupState;
  /** Current user's seat index, or -1 if spectating. */
  mySeat: number;
  /** The series being shown (Playoff Run vs CPUs: tap any series to see it). */
  selected?: { round: number; index: number } | null;
  onSelect?: (round: number, index: number) => void;
}

/** A group draft's playoff bracket (Playoff Run), drawn by BracketView. */
export default function VisualBracket({ results, state, mySeat, selected, onSelect }: VisualBracketProps) {
  const side = (seat: number, wins: number | null, won: boolean, other: number | null): BracketSide => ({
    seed: results.seeds.indexOf(seat) + 1,
    name: state.seats[seat].name,
    wins,
    won,
    me: seat === mySeat,
    rating: results.teamRatings[seat],
    favorite: other === null || results.teamRatings[seat] >= results.teamRatings[other],
    href: `/profile/${state.seats[seat].userId}`,
  });
  const rounds = results.rounds.map((round) =>
    round.map((s) => {
      const bye = s.b === null;
      const aWon = s.winner === s.a;
      return {
        a: side(s.a, s.series ? s.series.userWins : null, !bye && aWon, s.b),
        b: bye ? null : side(s.b as number, s.series ? s.series.cpuWins : null, !aWon, s.a),
      };
    }),
  );
  return <BracketView rounds={rounds} selected={selected} onSelect={onSelect} />;
}
