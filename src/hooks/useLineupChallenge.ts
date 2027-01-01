"use client";

import { useMemo } from "react";
import { fetchChallenge, type Challenge, type ChallengeAttempt } from "@/data/lineupChallenges";
import { madeHere } from "@/data/challengeStorage";
import { rankChallenge, type ChallengeEntry } from "@/domain/pvp/lineupChallenge";
import { useAuth } from "./AuthContext";
import { useAsync, type AsyncState } from "./useAsync";

export type { Challenge, ChallengeAttempt };

export interface LoadedChallenge {
  challenge: Challenge;
  /** The maker and every try, ranked (rankChallenge): the maker's entry has the id "maker". */
  board: ChallengeEntry[];
  /** This viewer made it (signed in as its maker, or it was made in this browser). */
  mine: boolean;
  /** This viewer's own try, when signed in and they've taken it. */
  myAttempt: ChallengeAttempt | null;
}

/** A "beat my lineup" challenge by id with its ranked board; `failed` when it doesn't exist or can't load. */
export function useLineupChallenge(id: string): AsyncState<LoadedChallenge> {
  const { user } = useAuth();
  const loaded = useAsync(async () => {
    const r = await fetchChallenge(id);
    if (!r.ok) throw new Error(r.error);
    return r;
  }, [id]);
  return useMemo((): AsyncState<LoadedChallenge> => {
    if (loaded.status !== "done") return loaded;
    const { challenge, attempts } = loaded.data;
    const maker: ChallengeEntry = {
      id: "maker",
      userId: challenge.creator_id,
      name: challenge.creator_name,
      avatar: challenge.creator_avatar,
      series: challenge.creator_series,
      teamRating: Number(challenge.creator_team_rating),
      at: challenge.created_at,
    };
    const tries: ChallengeEntry[] = attempts.map((a) => ({
      id: a.id,
      userId: a.user_id,
      name: a.name,
      avatar: a.avatar,
      series: a.series,
      teamRating: Number(a.team_rating),
      at: a.created_at,
    }));
    return {
      status: "done",
      data: {
        challenge,
        board: rankChallenge([maker, ...tries]),
        mine: (user ? user.id === challenge.creator_id : false) || madeHere(challenge.id),
        myAttempt: user ? (attempts.find((a) => a.user_id === user.id) ?? null) : null,
      },
    };
  }, [loaded, user]);
}
