import { card, SectionLabel } from "@/components/ui";
import type { AnalyticsReport } from "@/domain/site/analyticsReport";
import AnalyticsDayTable, { dayLabel } from "./AnalyticsDayTable";
import BarChart from "./BarChart";

// Validated as a pair on the dark surface (dataviz validator: lightness, chroma, CVD, contrast).
const VISITORS = "fill-amber-600";
const SIGNED_IN = "fill-sky-500";

/** The analytics report: the chosen day at a glance, visitors per day, that day hour by hour, and every day as a table. */
export default function AnalyticsReportView({
  report,
  onDay,
}: {
  report: AnalyticsReport;
  onDay: (day: string) => void;
}) {
  const today = report.days[report.days.length - 1];
  const sel = report.days.find((d) => d.day === report.day) ?? today;
  const total = (k: "visitors" | "signups" | "games" | "draftsStarted") => report.days.reduce((s, d) => s + d[k], 0);
  const hourLabels = report.hours.map((h) => hourName(h.hour));
  const peak = report.hours.reduce((a, b) => (b.visitors > a.visitors ? b : a), report.hours[0]);

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label={`${dayLabel(sel.day)} at a glance`}
        className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6"
      >
        <Tile label="Visitors" value={sel.visitors} sub={`${sel.newVisitors} new · ${sel.returning} back`} />
        <Tile label="Signed in" value={sel.signedIn} sub={pctOf(sel.signedIn, sel.visitors, "of visitors")} />
        <Tile
          label="Accounts active"
          value={sel.players}
          sub={`${sel.signups} sign-up${sel.signups === 1 ? "" : "s"}`}
        />
        <Tile label="Drafts" value={sel.draftsStarted} sub={`${sel.draftsFinished} finished`} />
        <Tile label="Games saved" value={sel.games} sub={`${sel.online} online · ${sel.groups} group`} />
        <Tile
          label="Busiest hour"
          value={peak.visitors > 0 ? hourName(peak.hour) : "–"}
          sub={`${peak.visitors} visitors`}
        />
      </section>

      <section aria-labelledby="daily-h" className={`${card} flex flex-col gap-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <SectionLabel id="daily-h">Visitors per day</SectionLabel>
          <p className="text-xs text-neutral-400">
            {total("visitors")} visits · {total("draftsStarted")} drafts · {total("games")} games · {total("signups")}{" "}
            sign-ups in {report.days.length} days. Tap a day for its hours.
          </p>
        </div>
        <BarChart
          label="Visitors and signed-in visitors per day"
          labels={report.days.map((d) => dayLabel(d.day))}
          tick={(_, i) => report.days[i].day.slice(5).replace("-", "/")}
          series={[
            { name: "Visitors", fill: VISITORS, values: report.days.map((d) => d.visitors) },
            { name: "Signed in", fill: SIGNED_IN, values: report.days.map((d) => d.signedIn) },
          ]}
          selected={report.days.findIndex((d) => d.day === sel.day)}
          onSelect={(i) => onDay(report.days[i].day)}
        />
      </section>

      <section aria-labelledby="hourly-h" className={`${card} flex flex-col gap-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <SectionLabel id="hourly-h">{dayLabel(sel.day)}, hour by hour</SectionLabel>
          <p className="text-xs text-neutral-400">Eastern time. A visitor counts in every hour they were active.</p>
        </div>
        <BarChart
          label={`Visitors and signed-in visitors each hour on ${dayLabel(sel.day)}`}
          labels={hourLabels}
          tick={(l, i) => (i % 3 === 0 ? l : "")}
          series={[
            { name: "Visitors", fill: VISITORS, values: report.hours.map((h) => h.visitors) },
            { name: "Signed in", fill: SIGNED_IN, values: report.hours.map((h) => h.signedIn) },
          ]}
        />
        <p className="text-2xs font-bold uppercase tracking-[0.12em] text-neutral-500">Drafts started</p>
        <BarChart
          label={`Drafts started each hour on ${dayLabel(sel.day)}`}
          height={130}
          labels={hourLabels}
          tick={(l, i) => (i % 3 === 0 ? l : "")}
          series={[{ name: "Drafts started", fill: VISITORS, values: report.hours.map((h) => h.draftsStarted) }]}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <List title="Where they drafted" rows={report.places.map((p) => [p.place, p.drafts])} empty="No drafts." />
          <List
            title="Where new visits came from"
            rows={sel.referrers.map((r) => [r.host, r.visits])}
            empty="All direct (no referrer)."
          />
        </div>
      </section>

      {report.days.some((d) => d.visitors > 0) && report.days[0].visitors === 0 && (
        <p className="text-xs text-neutral-500">
          Visitor tracking began {dayLabel(report.days.find((d) => d.visitors > 0)!.day)}; days before that show
          accounts and games only.
        </p>
      )}
      <section aria-labelledby="table-h" className={`${card} flex flex-col gap-2 p-4 sm:p-5`}>
        <SectionLabel id="table-h">Every day</SectionLabel>
        <AnalyticsDayTable days={report.days} selected={sel.day} onSelect={onDay} />
      </section>
      <p className="text-2xs text-neutral-500">Built {new Date(report.builtAt).toLocaleString()}.</p>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: number | string; sub: string }) {
  return (
    <div className={`${card} px-3.5 py-3`}>
      <p className="text-2xs font-bold uppercase tracking-[0.12em] text-neutral-500">{label}</p>
      <p className="font-mono text-2xl font-bold text-white">{value}</p>
      <p className="text-2xs text-neutral-400">{sub}</p>
    </div>
  );
}

function List({ title, rows, empty }: { title: string; rows: [string, number][]; empty: string }) {
  return (
    <div>
      <p className="mb-1.5 text-2xs font-bold uppercase tracking-[0.12em] text-neutral-500">{title}</p>
      {rows.length === 0 ? (
        <p className="text-xs text-neutral-500">{empty}</p>
      ) : (
        <ul className="flex flex-col">
          {rows.slice(0, 8).map(([name, n]) => (
            <li key={name} className="flex justify-between border-b border-neutral-900 py-1.5 text-sm last:border-0">
              <span className="truncate text-neutral-300">{name}</span>
              <span className="font-mono text-white">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const hourName = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "a" : "p"}`;
const pctOf = (n: number, of: number, what: string) => (of > 0 ? `${Math.round((n / of) * 100)}% ${what}` : "–");
