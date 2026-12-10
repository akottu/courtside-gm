"use client";

import { useEffect, useState } from "react";
import { btnOutline, card, PageHeader, PageMain } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useAdminActivity } from "@/hooks/useAdminActivity";
import { MODE_GROUPS, SINGLE_MODE_FILTERS, type ModeFilter } from "@/domain/site/activityFeed";
import type { Audience } from "@/domain/site/analyticsReport";
import ActivityGameRow from "./ActivityGameRow";
import AdminTabs from "./AdminTabs";
import AudienceFilter from "./AudienceFilter";

/** Everything anyone has played, newest first, with filters. Admins only. */
export default function ActivityDashboard() {
  const { user, loading: authLoading } = useAuth();
  const [who, setWho] = useState<Audience>("all");
  const [mode, setMode] = useState<ModeFilter>("all");
  const feed = useAdminActivity(who, mode, Boolean(user));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const today = feed.today;
  return (
    <PageMain>
      <PageHeader
        title="Recent activity"
        subtitle="Everything played on the site, newest first: drafts, solo runs, daily puzzles and group games, by real users, the AI GMs and you."
        right={
          <button type="button" onClick={feed.reload} className={btnOutline} disabled={feed.loading}>
            Refresh
          </button>
        }
      />
      <AdminTabs />
      <div className="flex flex-wrap items-center gap-3">
        <AudienceFilter value={who} onChange={setWho} />
        <label className="flex items-center gap-2 text-sm text-neutral-400">
          Mode
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="min-h-10 rounded-full border border-neutral-700 bg-surface px-3 text-sm font-semibold text-white"
          >
            {MODE_GROUPS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
            <optgroup label="One mode">
              {SINGLE_MODE_FILTERS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
      </div>

      {!authLoading && !user && <p className="text-neutral-400">Sign in with the admin account to see this.</p>}
      {today && (
        <p className="text-sm text-neutral-400">
          Today (Eastern), these modes: <span className="font-semibold text-white">{today.drafts}</span>{" "}
          {today.drafts === 1 ? "game" : "games"} played,{" "}
          <span className="font-semibold text-white">{today.people + today.ai}</span>{" "}
          {today.people + today.ai === 1 ? "play" : "plays"} ({today.people} by real users, {today.ai} by AI GMs). A
          head-to-head or group game is one game with a play for each person in it; a Franchise signing is a play.
        </p>
      )}

      <section aria-label="Games" className={`${card} px-4 sm:px-5`}>
        {feed.games.length > 0 && (
          <ul>
            {feed.games.map((g) => (
              <ActivityGameRow key={g.id} game={g} now={now} />
            ))}
          </ul>
        )}
        {user && feed.loading && feed.games.length === 0 && (
          <div className="flex flex-col gap-3 py-4" aria-busy>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-neutral-900" />
            ))}
          </div>
        )}
        {!feed.loading && !feed.error && feed.games.length === 0 && user && (
          <p className="py-6 text-sm text-neutral-400">No games for these filters.</p>
        )}
        {feed.error && <p className="py-4 text-sm text-red-400">{feed.error}</p>}
      </section>

      {feed.hasMore && (
        <button type="button" onClick={feed.loadMore} disabled={feed.loading} className={`${btnOutline} self-center`}>
          {feed.loading ? "Loading…" : "Load older games"}
        </button>
      )}
    </PageMain>
  );
}
