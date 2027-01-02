"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import RatingLine from "@/components/results/RatingLine";
import Coins from "@/components/ui/Coins";
import Icon from "@/components/ui/Icon";
import type { Opponent } from "@/domain/modes/catalog";
import type { DraftState } from "@/domain/draft/draft";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { tagTeamCoins } from "@/domain/progression/coins";
import type { GroupResults, GroupState } from "@/domain/pvp/groupDraft";
import { teamMoney, teamRoster, teamSeats } from "@/domain/pvp/tagTeam";
import { teamStrength, type SeriesResult } from "@/domain/simulation/simulation";
import type { GameOrigin } from "@/hooks/gameOrigin";
import GroupDraftHistory from "./GroupDraftHistory";

/**
 * Tag Team's result, as a 1v1's: your team's roster against theirs ("Your
 * Team" and "Their Team"; the GMs are named in the title) and the one
 * best-of-7 between them. What each GM put in on each player is in the draft
 * history, not on the lineups.
 */
export default function TagTeamResults({
  state,
  results,
  me,
  category,
  rating,
  origin,
  vs,
  onRunItBack,
  rerunBusy,
}: {
  state: GroupState;
  results: GroupResults;
  me: number;
  category: string;
  rating: { change: number; after?: number | null } | null;
  origin: GameOrigin;
  vs?: Opponent;
  onRunItBack?: () => void;
  rerunBusy: boolean;
}) {
  const teams = state.teams!;
  const mine = me >= 0 ? teams[me] : 0;
  const theirs = 1 - mine;
  const raw = results.rounds[0]?.[0]?.series as SeriesResult;
  // The series is stored from team 1's side; seen from yours.
  const series: SeriesResult =
    mine === 0
      ? raw
      : {
          ...raw,
          games: raw.games.map((g) => ({ ...g, userScore: g.cpuScore, cpuScore: g.userScore, userWin: !g.userWin })),
          userWins: raw.cpuWins,
          cpuWins: raw.userWins,
          winner: raw.winner === "user" ? "cpu" : "user",
        };
  const won = series.winner === "user";
  const [myRoster, theirRoster] = [teamRoster(state, mine), teamRoster(state, theirs)];
  const strength = (r: typeof myRoster) => teamStrength(r) + chemistryBoost(r, category);
  const name = (seat: number) => (seat === me ? "You" : state.seats[seat].name);
  const gms = (team: number) => teamSeats(state, team).map(name).join(" & ");
  const draft: DraftState = {
    category,
    pool: state.pool,
    queue: [],
    currentPlayer: null,
    userBudget: teamMoney(state, mine),
    cpuBudget: teamMoney(state, theirs),
    userRoster: myRoster,
    cpuRoster: theirRoster,
    phase: "done",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    tieCounts: {},
    autoAward: null,
    history: [],
    humans: ["user"],
    pendingSide: null,
    difficulty: "starter",
  };
  return (
    <ModeResults
      draft={draft}
      series={series}
      opponent="Their Team"
      userLabel="Your Team"
      opponentLabel="Their Team"
      seriesTitle={`Tag Team · ${gms(mine)} vs ${gms(theirs)}`}
      userStrength={strength(myRoster)}
      cpuStrength={strength(theirRoster)}
      resultText={`${won ? "YOUR TEAM WINS" : "YOUR TEAM LOSES"} ${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`}
      opponentDrafted
      historyView={<GroupDraftHistory state={state} me={me} />}
      status={
        <div
          className={`rounded-2xl border px-6 py-4 text-center ${won ? "border-accent-line/40 bg-accent-fill/5" : "border-danger-line/40 bg-danger-fill/5"}`}
        >
          <Eyebrow className="text-ink-muted">
            <Icon name="group" /> Tag Team · {gms(mine)}
          </Eyebrow>
          <p className={`mt-1 text-xl font-title font-extrabold ${won ? "text-accent" : "text-danger"}`}>
            {won ? "Your team won the series!" : "Your team lost the series"}
          </p>
          {me >= 0 && (
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-ink-body">
              Your coins: <Coins amount={tagTeamCoins(won)} />
            </p>
          )}
          {rating && <RatingLine label="Tag Team rating" change={rating.change} after={rating.after} />}
        </div>
      }
      actions={<ResultActions origin={origin} mode="tag-team" vs={vs} onRunItBack={onRunItBack} disabled={rerunBusy} />}
    />
  );
}
