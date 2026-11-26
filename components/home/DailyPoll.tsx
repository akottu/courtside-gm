"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { modeInfo } from "@/components/home/modeInfo";
import { card } from "@/components/ui";
import { pollDay, pollFor, shownCounts, type DailyPoll as Poll } from "@/lib/dailyPoll";
import { getAccessToken } from "@/lib/getAccessToken";
import { setupHref } from "@/lib/lastSetup";
import { visitorId } from "@/lib/track";

interface Results {
  poll: Poll;
  counts: [number, number];
  mine: 0 | 1 | null;
}

/** Where to try a mode from the poll. */
function hrefFor(mode: string): string {
  if (mode === "cut") return "/play/friends?mode=gauntlet";
  return setupHref({ mode, category: null, difficulty: "starter" });
}

/** The daily poll: two modes, tap the one you like better, then see the split. */
export default function DailyPoll() {
  const [data, setData] = useState<Results | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const day = pollDay();
    // Show the question right away; counts and your vote follow.
    setData({ poll: pollFor(day), counts: shownCounts(day, [0, 0]), mine: null });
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
    if (!data || busy) return;
    setBusy(true);
    // Show it at once; the server's counts replace these.
    const counts: [number, number] = [...data.counts];
    if (data.mine !== null) counts[data.mine]--;
    counts[choice]++;
    setData({ ...data, counts, mine: choice });
    try {
      const token = await getAccessToken();
      const res = await fetch("/api/poll", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ choice, vid: visitorId() }),
      });
      if (res.ok) setData((await res.json()) as Results);
    } catch {
      /* the optimistic count stays */
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <div className={`${card} min-h-[148px] animate-pulse`} />;
  const total = data.counts[0] + data.counts[1];
  const voted = data.mine !== null;

  return (
    <section aria-labelledby="poll-h" className={`${card} flex min-w-0 flex-col gap-3 p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="poll-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Daily poll
        </h2>
        <span className="text-xs text-neutral-500">
          {total} vote{total === 1 ? "" : "s"} · new one tomorrow
        </span>
      </div>
      <p className="text-lg font-extrabold text-white">{data.poll.question}</p>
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
              className={`relative min-h-[64px] overflow-hidden rounded-xl border px-3 py-2.5 text-left transition ${
                mine ? "border-violet-400" : "border-neutral-800 hover:border-neutral-600"
              }`}
            >
              {voted && (
                <span
                  className={`absolute inset-y-0 left-0 ${mine ? "bg-violet-400/20" : "bg-neutral-800/60"}`}
                  style={{ width: `${pct}%` }}
                  aria-hidden
                />
              )}
              <span className="relative flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <Icon name={info.icon} className="shrink-0 text-lg" style={{ color: info.color }} />
                  <span className="truncate text-[15px] font-bold text-white">{info.name}</span>
                </span>
                {voted && <span className="font-mono text-sm font-bold text-neutral-200">{pct}%</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-neutral-500">
        {voted ? (
          <>
            Thanks! Change your mind any time today. Haven&rsquo;t tried one?{" "}
            {data.poll.options.map((m, i) => (
              <span key={m}>
                {i > 0 && " or "}
                <Link href={hrefFor(m)} className="font-semibold text-neutral-300 underline-offset-2 hover:underline">
                  {modeInfo(m).name}
                </Link>
              </span>
            ))}
          </>
        ) : (
          "Tap one to vote and see how everyone else picked."
        )}
      </p>
    </section>
  );
}
