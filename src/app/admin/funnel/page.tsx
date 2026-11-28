"use client";

import { useEffect, useState } from "react";
import SiteHeader from "@/components/site/SiteHeader";
import { card, PageHeader, PageMain, SectionLabel } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import type { FunnelReport } from "@/domain/site/funnelReport";
import { modeInfo } from "@/components/home/modeInfo";

type PollRow = { day: string; options: [string, string]; people: [number, number] };
import { supabase } from "@/data/supabase";

const RANGES = [7, 14, 30, 90];
const pct = (n: number, of: number) => (of > 0 ? `${Math.round((n / of) * 100)}%` : "–");

/** Who arrives, drafts, finishes, shares and comes back (src/data/track → funnel_events). Admins only. */
export default function FunnelPage() {
  const { user, loading } = useAuth();
  const [days, setDays] = useState(14);
  const [report, setReport] = useState<(FunnelReport & { polls?: PollRow[] }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !supabase) return;
    const client = supabase;
    let cancelled = false;
    setError(null);
    void (async () => {
      const { data } = await client.auth.getSession();
      const res = await fetch(`/api/admin/funnel?days=${days}`, {
        headers: { authorization: `Bearer ${data.session?.access_token ?? ""}` },
      });
      const body = await res.json().catch(() => ({ error: "Couldn't read the report." }));
      if (cancelled) return;
      if (!res.ok) setError(body.error ?? "Couldn't load the report.");
      else setReport(body as FunnelReport & { polls?: PollRow[] });
    })();
    return () => {
      cancelled = true;
    };
  }, [user, days]);

  const f = report?.funnel;
  const steps = f
    ? [
        { label: "Arrived (new)", n: f.arrived, of: f.arrived },
        { label: "Started a draft", n: f.started, of: f.arrived },
        { label: "Finished a draft", n: f.finished, of: f.arrived },
        { label: "Shared", n: f.shared, of: f.arrived },
        { label: "Came back (any later day)", n: f.cameBack, of: f.arrived },
      ]
    : [];

  return (
    <>
      <SiteHeader />
      <PageMain>
        <PageHeader
          title="Funnel"
          subtitle="Real visitors only: bots, crawlers, your own account and ?notrack=1 devices are left out."
          right={
            <div role="group" aria-label="Range" className="flex gap-1.5">
              {RANGES.map((d) => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  aria-pressed={days === d}
                  className={`min-h-10 rounded-full border px-3.5 text-sm font-semibold ${days === d ? "border-amber-500 bg-amber-500/10 text-amber-300" : "border-neutral-700 text-neutral-300 hover:border-neutral-500"}`}
                >
                  {d}d
                </button>
              ))}
            </div>
          }
        />

        {!loading && !user && <p className="text-neutral-400">Sign in with the admin account to see this.</p>}
        {error && <p className="text-red-400">{error}</p>}
        {user && !report && !error && <p className="text-neutral-500">Loading…</p>}

        {report && f && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Visitors", report.visitors],
                ["New", report.newVisitors],
                ["Came back", report.returningVisitors],
                ["Events", report.events],
              ].map(([label, n]) => (
                <div key={label} className={`${card} p-4`}>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-400">{label}</p>
                  <p className="mt-1 font-mono text-3xl font-extrabold text-white">{n}</p>
                </div>
              ))}
            </div>

            <section aria-labelledby="funnel-h" className={`${card} flex flex-col gap-3 p-5`}>
              <SectionLabel id="funnel-h">New visitors in the last {report.days} days</SectionLabel>
              <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
                {steps.map((s) => (
                  <li key={s.label} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-neutral-200">{s.label}</span>
                      <span className="font-mono text-neutral-300">
                        {s.n} <span className="text-neutral-500">· {pct(s.n, s.of)}</span>
                      </span>
                    </div>
                    <span className="h-2 overflow-hidden rounded-full bg-neutral-800">
                      <span
                        className="block h-full rounded-full bg-amber-500"
                        style={{ width: s.of ? `${(s.n / s.of) * 100}%` : 0 }}
                      />
                    </span>
                  </li>
                ))}
              </ol>
              <p className="text-sm text-neutral-400">
                Came back within 7 days: <span className="font-mono text-white">{f.cameBackWeek}</span> of the{" "}
                {f.weekCohort} who arrived at least a week ago ({pct(f.cameBackWeek, f.weekCohort)}).
              </p>
            </section>

            <div className="grid gap-5 md:grid-cols-2">
              <section aria-labelledby="places-h" className={`${card} p-5`}>
                <SectionLabel id="places-h">Drafts by place</SectionLabel>
                <Table
                  head={["Place", "Started", "Finished", "Done"]}
                  rows={report.places.map((p) => [p.place, p.started, p.finished, pct(p.finished, p.started)])}
                  empty="No drafts yet."
                />
              </section>
              <section aria-labelledby="ref-h" className={`${card} p-5`}>
                <SectionLabel id="ref-h">Where new visitors came from</SectionLabel>
                <Table
                  head={["Source", "Visitors"]}
                  rows={report.referrers.map((r) => [r.host, r.visitors])}
                  empty="No new visitors yet."
                />
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-neutral-400">Devices</p>
                <p className="mt-1 text-sm text-neutral-300">
                  {report.devices.map((d) => `${d.device} ${d.visitors}`).join(" · ") || "–"}
                </p>
                <p className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-neutral-400">Shares</p>
                <p className="mt-1 text-sm text-neutral-300">
                  {report.shares.map((s) => `${s.what} ${s.count}`).join(" · ") || "–"}
                </p>
              </section>
            </div>

            <section aria-labelledby="daily-h" className={`${card} p-5`}>
              <SectionLabel id="daily-h">By day (Eastern)</SectionLabel>
              <Table
                head={["Day", "Visitors", "New", "Back", "Started", "Finished", "Shared"]}
                rows={report.daily.map((d) => [
                  d.day,
                  d.visitors,
                  d.newVisitors,
                  d.returning,
                  d.started,
                  d.finished,
                  d.shared,
                ])}
                empty="Nothing yet."
              />
            </section>

            <section aria-labelledby="polls-h" className={`${card} p-5`}>
              <SectionLabel id="polls-h">Daily polls (people only)</SectionLabel>
              <Table
                head={["Day", "Option A", "Votes", "Option B", "Votes"]}
                rows={(report.polls ?? []).map((p) => [
                  p.day,
                  modeInfo(p.options[0]).name,
                  `${p.people[0]} (${pct(p.people[0], p.people[0] + p.people[1])})`,
                  modeInfo(p.options[1]).name,
                  `${p.people[1]} (${pct(p.people[1], p.people[0] + p.people[1])})`,
                ])}
                empty="No votes yet (run db/schema/09-site.sql if you haven't)."
              />
            </section>
          </>
        )}
      </PageMain>
    </>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: (string | number)[][]; empty: string }) {
  if (rows.length === 0) return <p className="mt-3 text-sm text-neutral-500">{empty}</p>;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-neutral-500">
            {head.map((h, i) => (
              <th key={h} className={`pb-2 font-semibold ${i ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={String(r[0])} className="border-t border-neutral-800">
              {r.map((c, i) => (
                <td key={i} className={`py-2 ${i ? "text-right font-mono text-neutral-200" : "text-neutral-300"}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
