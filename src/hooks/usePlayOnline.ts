"use client";

import type { GroupLobbyMode } from "@/domain/modes/modes";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthContext";
import { groupAction } from "./groupClient";
import { matchAction } from "./matchClient";

/**
 * Starting an online game: a rated 1v1 (joins the oldest open game of the mode
 * or opens one) or a group mode's open lobby (The Cut, Sealed List). Signed
 * out, it asks to sign in.
 */
export function usePlayOnline() {
  const { user, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const playOnline = useCallback(
    async (mode: string) => {
      if (!user) return void signInWithGoogle();
      setFinding(true);
      setError(null);
      const result = await matchAction({ op: "quick", mode, format: "rounds" });
      setFinding(false);
      if (!result.ok) return setError(result.error);
      router.push(`/match/${result.data.id as string}`);
    },
    [user, signInWithGoogle, router],
  );

  const joinLobby = useCallback(
    async (key: GroupLobbyMode) => {
      if (!user) return void signInWithGoogle();
      setFinding(true);
      setError(null);
      const res = await groupAction({ op: "online_lobby", mode: key, join: true });
      setFinding(false);
      if (!res.ok) return setError(res.error);
      router.push(`/group/${(res.data as { id: string }).id}`);
    },
    [user, signInWithGoogle, router],
  );

  return { playOnline, joinLobby, finding, error, clearError: () => setError(null) };
}
