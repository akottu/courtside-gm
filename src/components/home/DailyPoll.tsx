"use client";

import Coins from "@/components/ui/Coins";
import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import { modeInfo } from "./modeInfo";
import { card } from "@/components/ui";
import { pollDay, pollFor, shownCounts, type DailyPoll as Poll } from "@/domain/progression/dailyPoll";
import { getAccessToken } from "@/data/getAccessToken";
import { visitorId } from "@/data/track";
import { readCached, useIsoLayoutEffect, writeCached } from "@/hooks/useCachedState";
import { useAuth } from "@/hooks/AuthContext";
import { useCoins } from "@/hooks/useCoins";
import { COINS } from "@/domain/progression/coins";

interface Results {
  poll: Poll;
  counts: [number, number];
  mine: 0 | 1 | null;
  /** After a vote: coins credited for it (0 for a visitor, or if already paid today). */
  coins?: number;
}

/** The daily poll: two modes, tap the one you like better (signed in: coins for it), then see the split. */
export default function DailyPoll() {
  const [data, setData] = useState<Results | null>(null);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(0);
  const { user } = useAuth();
  const { refresh: refreshCoins } = useCoins();

  // Keep the latest results (with your vote) for today, so they're there next visit.
  useEffect(() => {
    if (data) writeCached(`poll:${pollDay()}`, data);
  }, [data]);

  useIsoLayoutEffect(() => {
    const day = pollDay();
    // Show the question right away (last visit's results if any); fresh counts and your vote follow.
    setData(readCached<Results>(`poll:${day}`) ?? { poll: pollFor(day), counts: shownCounts(day, [0, 0]), mine: null });
    let cancelled = false;
    void (async () => {
      try {
        const token = await getAccessToken();
        const res = await fetch(`/api/poll?vid=${encodeURIComponent(visitorId())}`, {
          headers: token ? { authorization: `Bearer ${token}` } : {},
        });
        if (res.ok && !cancelled) setData((await res.json()) as Results);
      } catch {
        /* keep the question up */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function vote(choice: 0 | 1) {
    if (!data || busy || data.mine !== null) return;
    setBusy(true);
    // Show it at once; the server's counts replace these.
    const counts: [number, number] = [...data.counts];
    counts[choice]++;
    setData({ ...data, counts, mine: choice });
    try {
      const token = await getAccessToken();
      const res = await fetch("/api/poll", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ choice, vid: visitorId() }),
      });
      if (res.ok) {
        const r = (await res.json()) as Results;
        setData(r);
        if (r.coins) {
          setPaid(r.coins);
          refreshCoins();
        }
      }
    } catch {
      /* the optimistic count stays */
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <div className={`${card} min-h-[76px] animate-pulse`} />;
  const total = data.counts[0] + data.counts[1];
  const voted = data.mine !== null;

  return (
    <section aria-labelledby="poll-h" className={`${card} flex min-w-0 flex-col gap-1.5 px-4 py-3`}>
      <h2
        id="poll-h"
        className="flex items-baseline justify-between gap-2 text-3xs font-bold uppercase tracking-[0.16em] text-neutral-500"
      >
        <span className="truncate">Daily poll · {data.poll.question}</span>
        <span className="shrink-0 font-normal normal-case tracking-normal">
          {paid > 0 ? (
            <Coins amount={paid} plus />
          ) : !voted && user ? (
            <span className="font-bold text-brand-400">
              Vote: <Coins amount={COINS.POLL_VOTE} plus />
            </span>
          ) : (
            <>
              {total} vote{total === 1 ? "" : "s"}
            </>
          )}
        </span>
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {data.poll.options.map((mode, i) => {
          const info = modeInfo(mode);
          const pct = total > 0 ? Math.round((data.counts[i] / total) * 100) : 50;
          const mine = data.mine === i;
          return (
            <button
              key={mode}
              onClick={() => void vote(i as 0 | 1)}
              aria-pressed={mine}
              disabled={voted}
              // Your pick takes its mode's group color (its icon's), not one color for every mode.
              className={`relative min-h-10 overflow-hidden rounded-lg border px-2.5 py-1.5 text-left transition ${
                mine ? "" : voted ? "border-neutral-800" : "border-neutral-800 hover:border-neutral-600"
              }`}
              style={mine ? { borderColor: info.color } : undefined}
            >
              {voted && (
                <span
                  className={`absolute inset-y-0 left-0 ${mine ? "" : "bg-neutral-800/60"}`}
                  style={{ width: `${pct}%`, ...(mine ? { background: `${info.color}33` } : {}) }}
                  aria-hidden
                />
              )}
              <span className="relative flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <Icon name={info.icon} className="shrink-0" style={{ color: info.color }} />
                  <span className="truncate text-sm font-bold text-white">{info.name}</span>
                </span>
                {voted && <span className="font-num text-sm font-bold text-neutral-200">{pct}%</span>}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
