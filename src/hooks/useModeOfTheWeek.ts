"use client";

import { pollWhileVisible } from "./pollWhileVisible";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchModeWeekStandings, fetchMyModeWeek, type ModeWeekRow } from "@/data/modeWeekBoard";
import { keepModeWeekToken, keptModeWeekToken, startModeWeekTry } from "@/data/modeWeekStart";
import { supabase } from "@/data/supabase";
import {
  currentModeWeek,
  currentModeWeekDay,
  openModeWeek,
  previousModeWeek,
  type ModeWeekDay,
} from "@/domain/progression/modeOfTheWeek";
import { useAuth } from "./AuthContext";

export type { ModeWeekRow };

/** Standings refresh this often while the week is open. */
const REFRESH_MS = 5 * 60_000;

/**
 * The home card's state: this week and last, today's pool, the board of the
 * week shown, and whether the player has had today's ranked try ("none",
 * "started", "played").
 */
export function useModeWeekCard(tab: "this" | "last", startAt?: Date) {
  const { user } = useAuth();
  // Starts at `startAt` (the cached home page's build time), so the first render matches the server's.
  const [now, setNow] = useState(() => startAt ?? new Date());
  // Ticks the countdown and rolls over to the new week Wednesday night.
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const week = useMemo(() => currentModeWeek(now), [now]);
  const today = useMemo(() => currentModeWeekDay(now), [now]);
  const last = useMemo(() => previousModeWeek(now), [now]);
  const shown = tab === "this" ? week : last;

  const [boards, setBoards] = useState<Record<string, ModeWeekRow[]>>({});
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    const load = () =>
      void fetchModeWeekStandings(client, shown.id).then((r) => {
        if (!active) return;
        if (r.ok) setBoards((b) => ({ ...b, [shown.id]: r.rows }));
        setFailed(!r.ok);
      });
    load();
    // A closed week can't change.
    const stopPolling = tab === "this" ? pollWhileVisible(load, REFRESH_MS) : null;
    return () => {
      active = false;
      stopPolling?.();
    };
  }, [shown.id, tab]);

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

  return { now, week, today, last, shown, rows: boards[shown.id] ?? null, failed, mine };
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
 * On a mode's page: today's Mode of the Week, when the page was opened with
 * its ?week= (null otherwise). Starting it asks the server for the ranked
 * try; only the first start of the day gets one.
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
