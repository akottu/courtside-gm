"use client";

import { useEffect, useState } from "react";
import { btnOutline, card, PageHeader, PageMain } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useAdminActivity } from "@/hooks/useAdminActivity";
import { SAVED_MODE_NAMES, type ModeFilter } from "@/domain/site/activityFeed";
import type { Audience } from "@/domain/site/analyticsReport";
import ActivityGameRow from "./ActivityGameRow";
import AdminTabs from "./AdminTabs";
import AudienceFilter from "./AudienceFilter";

const GROUPS: { id: ModeFilter; label: string }[] = [
  { id: "all", label: "All modes" },
  { id: "vs-cpu", label: "Standard vs CPU" },
  { id: "h2h", label: "Head to head" },
  { id: "alt", label: "Alternative modes" },
];

/** Every game anyone has played, newest first, with filters. Admins only. */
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
        subtitle="Every game played on the site, newest first: real users, the AI GMs, and your own."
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
            {GROUPS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
            <optgroup label="One mode">
              {Object.entries(SAVED_MODE_NAMES).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
      </div>

      {!authLoading && !user && <p className="text-neutral-400">Sign in with the admin account to see this.</p>}
      {today && (
        <p className="text-sm text-neutral-400">
          Today (Eastern), these modes: <span className="font-semibold text-white">{today.drafts}</span> drafts, saved
          as <span className="font-semibold text-white">{today.people + today.ai}</span> games ({today.people} by real
          users, {today.ai} by AI GMs). A head-to-head draft saves a game for each side.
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
