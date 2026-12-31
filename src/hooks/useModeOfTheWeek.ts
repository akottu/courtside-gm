"use client";

import { refreshOnReturn } from "./pollWhileVisible";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchModeWeekDayStandings, fetchMyModeWeek, type ModeWeekRow } from "@/data/modeWeekBoard";
import { keepModeWeekToken, keptModeWeekToken, startModeWeekTry } from "@/data/modeWeekStart";
import { supabase } from "@/data/supabase";
import {
  currentModeWeekDay,
  dayBefore,
  modeWeekDay,
  modeWeekOfDay,
  openModeWeek,
  type ModeWeekDay,
} from "@/domain/progression/modeOfTheWeek";
import { useAuth } from "./AuthContext";

export type { ModeWeekRow };

/**
 * The home card's state: today's run of the week (its mode, pool and CPU), the
 * day shown (today, or yesterday's final board), that day's board, and whether
 * the player has started or played a try today ("none", "started", "played").
 */
export function useModeWeekCard(tab: "today" | "yesterday", startAt?: Date) {
  const { user } = useAuth();
  // Starts at `startAt` (the cached home page's build time), so the first render matches the server's.
  const [now, setNow] = useState(() => startAt ?? new Date());
  // Ticks the countdown and rolls over to the new day at midnight.
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const today = useMemo(() => currentModeWeekDay(now), [now]);
  const yesterday = useMemo(() => {
    const day = dayBefore(today.day);
    return modeWeekDay(modeWeekOfDay(day), day);
  }, [today.day]);
  const shown = tab === "today" ? today : yesterday;

  const [boards, setBoards] = useState<Record<string, ModeWeekRow[]>>({});
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    const load = () =>
      void fetchModeWeekDayStandings(client, shown.day).then((r) => {
        if (!active) return;
        if (r.ok) setBoards((b) => ({ ...b, [shown.day]: r.rows }));
        setFailed(!r.ok);
      });
    load();
    // Yesterday's board is final.
    const stopPolling = tab === "today" ? refreshOnReturn(load) : null;
    return () => {
      active = false;
      stopPolling?.();
    };
  }, [shown.day, tab]);

  const [mine, setMine] = useState<"none" | "started" | "played" | null>(null);
  const uid = user?.id ?? null;
  useEffect(() => {
    if (!supabase || !uid) return setMine(null);
    let active = true;
    void fetchMyModeWeek(supabase, today.id, today.day, uid).then((r) => {
      if (active) setMine(r.ok ? r.status : null);
    });
    return () => {
      active = false;
    };
  }, [uid, today.id, today.day]);

  return { now, today, shown, rows: boards[shown.day] ?? null, failed, mine };
}

export interface ModeWeekRun {
  /** Today's run of the week: its mode, pool, CPU level and seed. */
  week: ModeWeekDay;
  /** True: this draft is the ranked try. False: practice. Null: not known yet (or signed out). */
  ranked: boolean | null;
  /** Hand it to the save so the game counts. */
  token: string | null;
}

/**
 * On a mode's page: today's Weekly Mode, when the page was opened with its
 * ?week= (null otherwise). Opening it asks the server for a try's token (each
 * game saved with it counts, until the day's tries run out).
 */
export function useModeWeekRun(mode: string): ModeWeekRun | null {
  const params = useSearchParams();
  const weekId = params.get("week");
  // Fixed for the page's life: a draft that runs past midnight stays the day it started on.
  const [week] = useState(() => openModeWeek(mode, weekId, new Date()));
  const { user, loading } = useAuth();
  const [start, setStart] = useState<{ ranked: boolean; token: string | null } | null>(null);
  const uid = user?.id ?? null;
  // Asked once per page: a second ask would be told the try is taken (React runs effects twice in development).
  const asked = useRef(false);
  useEffect(() => {
    if (!week || loading || !uid || asked.current) return;
    asked.current = true;
    // This tab already holds today's ranked try (the page reloaded mid-draft): carry on with it.
    const kept = keptModeWeekToken(uid, week.id, week.day);
    if (kept) {
      setStart({ ranked: true, token: kept });
      return;
    }
    void startModeWeekTry(week.id).then((r) => {
      if (r.ok && r.ranked) keepModeWeekToken(uid, week.id, week.day, r.token);
      setStart(r.ok ? { ranked: r.ranked, token: r.ranked ? r.token : null } : { ranked: false, token: null });
    });
  }, [week, loading, uid]);
  if (!week) return null;
  return { week, ranked: start?.ranked ?? (loading || uid ? null : false), token: start?.token ?? null };
}
