"use client";

import { useState } from "react";
import { card, PageHeader, PageMain } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useAdminAnalytics } from "@/hooks/useAdminAnalytics";
import type { Audience } from "@/domain/site/analyticsReport";
import AdminTabs from "./AdminTabs";
import AnalyticsReportView from "./AnalyticsReportView";
import AudienceFilter from "./AudienceFilter";

const RANGES = [7, 14, 30, 90];

/** Visitors, signed-in visitors and what they did, per day and hour by hour. Admins only. */
export default function AnalyticsDashboard() {
  const { user, loading } = useAuth();
  const [days, setDays] = useState(14);
  const [day, setDay] = useState<string | null>(null);
  const [who, setWho] = useState<Audience>("people");
  const state = useAdminAnalytics(days, day, Boolean(user));

  return (
    <PageMain>
      <PageHeader
        title="Analytics"
        subtitle="Real users, the site's AI GMs, or both. Visitors are always real people (no crawlers, and never your own account). Days and hours are Eastern."
        right={
          <div role="group" aria-label="Range" className="flex gap-1.5">
            {RANGES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDays(d);
                  setDay(null);
                }}
                aria-pressed={days === d}
                className={`min-h-10 rounded-full border px-3.5 text-sm font-semibold ${days === d ? "border-brand-500 bg-brand-500/10 text-brand-300" : "border-neutral-700 text-neutral-300 hover:border-neutral-500"}`}
              >
                {d}d
              </button>
            ))}
          </div>
        }
      />
      <AdminTabs />
      <AudienceFilter value={who} onChange={setWho} />
      {!loading && !user && <p className="text-neutral-400">Sign in with the admin account to see this.</p>}
      {state.status === "failed" && <p className="text-red-400">{state.error}</p>}
      {user && state.status === "loading" && (
        <div className="flex flex-col gap-3" aria-busy>
          <div className={`${card} h-24 animate-pulse`} />
          <div className={`${card} h-64 animate-pulse`} />
          <div className={`${card} h-64 animate-pulse`} />
        </div>
      )}
      {state.status === "done" && <AnalyticsReportView report={state.data} who={who} onDay={setDay} />}
    </PageMain>
  );
}
