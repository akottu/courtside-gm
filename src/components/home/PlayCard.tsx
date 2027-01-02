"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { btnOutline, playCard } from "@/components/ui";
import { modeInfo } from "./modeInfo";
import { useAuth } from "@/hooks/AuthContext";
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { isReplayableMode, loadLastSetup, setupHref, type LastSetup } from "@/data/lastSetup";
import { replayMode } from "@/domain/modes/replay";
import { soloModeOf } from "@/domain/modes/storedModes";
import { NEW_GAME_HREF } from "@/domain/modes/catalog";
import { isValidPoolId } from "@/domain/players/pools";
import { supabase } from "@/data/supabase";
import Eyebrow from "@/components/kit/Eyebrow";
import ModeName from "@/components/kit/ModeName";

type Setup = Omit<LastSetup, "at">;

/**
 * The home page's Play row: one button that repeats the last game you
 * finished (in this browser, or your last saved game), and New game for
 * anything else. A first-timer gets a Standard draft on a random pool
 * against a Starter CPU.
 */
export default function PlayCard() {
  const { user } = useAuth();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [first, setFirst] = useState(false);

  useEffect(() => {
    const saved = loadLastSetup();
    if (saved) {
      setSetup(saved);
      return;
    }
    if (!user || !supabase) {
      setFirst(true);
      return;
    }
    // Nothing saved in this browser: your last saved game that can be played again.
    let cancelled = false;
    void supabase
      .from("games")
      .select("mode, category")
      .eq("user_id", user.id)
      .is("challenge_week", null)
      .order("played_at", { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (cancelled) return;
        for (const g of data ?? []) {
          const category = typeof g.category === "string" && isValidPoolId(g.category) ? g.category : null;
          const one: Setup = { mode: soloModeOf(g.mode as string), category, difficulty: "starter" };
          if (isReplayableMode(one.mode)) return setSetup(one);
        }
        setFirst(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const s = setup ?? { mode: "standard", category: null, difficulty: "starter" as const };
  const info = modeInfo(s.mode);
  // Runs pick their own pools and CPUs each round.
  const run = replayMode(s.mode)?.replay === "run";
  const ready = setup !== null || first;

  return (
    <section
      aria-labelledby="play-h"
      className={`${playCard} flex w-full min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-4`}
    >
      <div className="min-w-0 flex-1">
        <Eyebrow className="text-accent">{first ? "Your first draft" : "Play again"}</Eyebrow>
        <ModeName as="h2" id="play-h" size="xl" className="mt-0.5 flex min-w-0 items-center gap-2 text-ink">
          <Icon name={info.icon} className="shrink-0" style={{ color: info.color }} />
          <span className="truncate">{info.name}</span>
        </ModeName>
        <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[13px] text-ink-body">
          {run ? (
            <span>Picks its own pools and CPUs</span>
          ) : (
            <>
              {s.category ? <PoolLabel id={s.category} /> : <span>Random pool</span>}
              <span>· vs CPU · {DIFFICULTY_LABELS[s.difficulty] ?? "Starter"}</span>
            </>
          )}
        </p>
        {!user && <p className="mt-1 text-xs text-ink-muted">No sign-in needed to play.</p>}
      </div>
      <div className="grid shrink-0 grid-cols-[2fr_1fr] gap-2 sm:flex">
        <Link
          href={ready ? setupHref(s) : "#"}
          aria-disabled={!ready}
          className="font-button flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent-fill px-7 text-lg font-extrabold text-neutral-950 transition hover:bg-accent-fill-bright active:scale-[0.99]"
        >
          <Icon name="play_arrow" /> Play
        </Link>
        {/* Every other way to play (another mode, a friend, online) starts on the New game screen. */}
        <Link href={NEW_GAME_HREF} className={`${btnOutline} min-h-12 whitespace-nowrap px-4`}>
          <Icon name="add" /> New game
        </Link>
      </div>
    </section>
  );
}
