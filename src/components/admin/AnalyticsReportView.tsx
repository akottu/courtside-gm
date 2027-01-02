import Eyebrow from "@/components/kit/Eyebrow";
import { card, SectionLabel } from "@/components/ui";
import { accountsFor, type AnalyticsDay, type AnalyticsReport, type Audience } from "@/domain/site/analyticsReport";
import AnalyticsDayTable, { dayLabel, type DayColumn } from "./AnalyticsDayTable";
import AnalyticsTile from "./AnalyticsTile";
import BarChart, { type BarSeries } from "./BarChart";
import RankedList from "./RankedList";

// Validated on the dark surface with the dataviz checker: amber/sky (visitors/signed in)
// and amber/violet (real users/AI GMs) each pass lightness, chroma, CVD and contrast.
const PEOPLE = "fill-amber-600";
const SIGNED_IN = "fill-sky-500";
const AI = "fill-violet-500";

/**
 * The analytics report for an audience: real users, the site's AI GMs, or both.
 * Visitor numbers are always real people (AI GMs don't browse), so they're
 * hidden for AI GMs alone; account activity follows the filter, and with both
 * shown it's split into real users and AI GMs.
 */
export default function AnalyticsReportView({
  report,
  who,
  onDay,
}: {
  report: AnalyticsReport;
  who: Audience;
  onDay: (day: string) => void;
}) {
  const days = report.days;
  const sel = days.find((d) => d.day === report.day) ?? days[days.length - 1];
  const people = who !== "ai";
  const acc = accountsFor(sel, who);
  const hourLabels = report.hours.map((h) => hourName(h.hour));
  const peak = report.hours.reduce((a, b) => (b.visitors > a.visitors ? b : a), report.hours[0]);
  const sum = (f: (d: AnalyticsDay) => number) => days.reduce((s, d) => s + f(d), 0);
  const dayLabels = days.map((d) => dayLabel(d.day));
  const dayTick = (_: string, i: number) => days[i].day.slice(5).replace("-", "/");
  const hourTick = (l: string, i: number) => (i % 3 === 0 ? l : "");
  const selIndex = days.findIndex((d) => d.day === sel.day);

  /** One series per audience shown: real users, AI GMs, or both side by side. */
  const split = (name: string, mine: (d: AnalyticsDay) => number, theirs: (d: AnalyticsDay) => number): BarSeries[] =>
    [
      who !== "ai" && { name: who === "all" ? `Real users` : name, fill: PEOPLE, values: days.map(mine) },
      who !== "people" && { name: who === "all" ? "AI GMs" : name, fill: AI, values: days.map(theirs) },
    ].filter(Boolean) as BarSeries[];
  const splitHours = (name: string, mine: number[], theirs: number[]): BarSeries[] =>
    [
      who !== "ai" && { name: who === "all" ? "Real users" : name, fill: PEOPLE, values: mine },
      who !== "people" && { name: who === "all" ? "AI GMs" : name, fill: AI, values: theirs },
    ].filter(Boolean) as BarSeries[];

  const columns: DayColumn[] = [
    ...(people
      ? [
          {
            label: "Visitors",
            title: "Browsers that did anything (real people)",
            value: (d: AnalyticsDay) => d.visitors,
          },
          { label: "Signed in", title: "Browsers active while signed in", value: (d: AnalyticsDay) => d.signedIn },
          { label: "New", title: "First-ever visit", value: (d: AnalyticsDay) => d.newVisitors },
          { label: "Back", title: "Had been here on an earlier day", value: (d: AnalyticsDay) => d.returning },
          { label: "Sign-ups", title: "New accounts", value: (d: AnalyticsDay) => d.signups },
          { label: "Drafts", title: "Drafts started", value: (d: AnalyticsDay) => d.draftsStarted },
        ]
      : []),
    {
      label: "Accounts",
      title: "Accounts that played, chatted or started a game",
      value: (d) => accountsFor(d, who).players,
    },
    { label: "Games", title: "Games saved", value: (d) => accountsFor(d, who).games },
    { label: "Online", title: "Online games started (each side counts)", value: (d) => accountsFor(d, who).online },
    { label: "Groups", title: "Group drafts started", value: (d) => accountsFor(d, who).groups },
    { label: "Chat", title: "Chat messages", value: (d) => accountsFor(d, who).chats },
    ...(who === "all"
      ? [
          {
            label: "AI share",
            title: "Share of games saved by AI GMs",
            value: (d: AnalyticsDay) => pct(d.aiGms.games, accountsFor(d, "all").games),
          },
        ]
      : []),
    ...(people
      ? [
          {
            label: "Phone",
            title: "Visitors on a phone",
            value: (d: AnalyticsDay) => (d.phone === null ? null : `${Math.round(d.phone * 100)}%`),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label={`${dayLabel(sel.day)} at a glance`}
        className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6"
      >
        {people && (
          <>
            <AnalyticsTile
              label="Visitors"
              value={sel.visitors}
              sub={`${sel.newVisitors} new · ${sel.returning} back`}
            />
            <AnalyticsTile
              label="Signed in"
              value={sel.signedIn}
              sub={pct(sel.signedIn, sel.visitors) + " of visitors"}
            />
          </>
        )}
        <AnalyticsTile
          label={who === "ai" ? "AI GMs active" : "Accounts active"}
          value={acc.players}
          sub={
            who === "all"
              ? `${sel.players} real · ${sel.aiGms.players} AI`
              : who === "people"
                ? `${sel.signups} sign-ups`
                : "of the AI GMs"
          }
        />
        {people && <AnalyticsTile label="Drafts" value={sel.draftsStarted} sub={`${sel.draftsFinished} finished`} />}
        <AnalyticsTile
          label="Games saved"
          value={acc.games}
          sub={
            who === "all" ? `${sel.games} real · ${sel.aiGms.games} AI` : `${acc.online} online · ${acc.groups} group`
          }
        />
        {people ? (
          <AnalyticsTile
            label="Busiest hour"
            value={peak.visitors > 0 ? hourName(peak.hour) : "–"}
            sub={`${peak.visitors} visitors`}
          />
        ) : (
          <>
            <AnalyticsTile label="Online games" value={acc.online} sub={`${acc.groups} group drafts`} />
            <AnalyticsTile label="Chat" value={acc.chats} sub="messages" />
          </>
        )}
      </section>

      {people && (
        <section aria-labelledby="daily-h" className={`${card} flex flex-col gap-3 p-4 sm:p-5`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <SectionLabel id="daily-h">Visitors per day</SectionLabel>
            <p className="text-xs text-neutral-400">
              {sum((d) => d.visitors)} visits · {sum((d) => d.draftsStarted)} drafts · {sum((d) => d.signups)} sign-ups
              in {days.length} days. Real people only. Tap a day for its hours.
            </p>
          </div>
          <BarChart
            label="Visitors and signed-in visitors per day"
            labels={dayLabels}
            tick={dayTick}
            series={[
              { name: "Visitors", fill: PEOPLE, values: days.map((d) => d.visitors) },
              { name: "Signed in", fill: SIGNED_IN, values: days.map((d) => d.signedIn) },
            ]}
            selected={selIndex}
            onSelect={(i) => onDay(days[i].day)}
          />
        </section>
      )}

      <section aria-labelledby="acct-h" className={`${card} flex flex-col gap-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <SectionLabel id="acct-h">Accounts and games per day</SectionLabel>
          <p className="text-xs text-neutral-400">
            {sum((d) => accountsFor(d, who).games)} games in {days.length} days
            {who === "all" &&
              ` (${pct(
                sum((d) => d.aiGms.games),
                sum((d) => accountsFor(d, "all").games),
              )} by AI GMs)`}
            .
          </p>
        </div>
        <Eyebrow size="sm" className="text-neutral-500">
          Accounts active
        </Eyebrow>
        <BarChart
          label="Accounts active per day"
          height={150}
          labels={dayLabels}
          tick={dayTick}
          series={split(
            "Accounts active",
            (d) => d.players,
            (d) => d.aiGms.players,
          )}
          selected={selIndex}
          onSelect={(i) => onDay(days[i].day)}
        />
        <Eyebrow size="sm" className="text-neutral-500">
          Games saved
        </Eyebrow>
        <BarChart
          label="Games saved per day"
          height={150}
          labels={dayLabels}
          tick={dayTick}
          series={split(
            "Games saved",
            (d) => d.games,
            (d) => d.aiGms.games,
          )}
          selected={selIndex}
          onSelect={(i) => onDay(days[i].day)}
        />
      </section>

      <section aria-labelledby="hourly-h" className={`${card} flex flex-col gap-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <SectionLabel id="hourly-h">{dayLabel(sel.day)}, hour by hour</SectionLabel>
          <p className="text-xs text-neutral-400">Eastern time. Anyone active in an hour counts in that hour.</p>
        </div>
        {people && (
          <BarChart
            label={`Visitors and signed-in visitors each hour on ${dayLabel(sel.day)}`}
            labels={hourLabels}
            tick={hourTick}
            series={[
              { name: "Visitors", fill: PEOPLE, values: report.hours.map((h) => h.visitors) },
              { name: "Signed in", fill: SIGNED_IN, values: report.hours.map((h) => h.signedIn) },
            ]}
          />
        )}
        <Eyebrow size="sm" className="text-neutral-500">
          Games saved
        </Eyebrow>
        <BarChart
          label={`Games saved each hour on ${dayLabel(sel.day)}`}
          height={130}
          labels={hourLabels}
          tick={hourTick}
          series={splitHours(
            "Games saved",
            report.hours.map((h) => h.games),
            report.hours.map((h) => h.aiGames),
          )}
        />
        {people && (
          <>
            <Eyebrow size="sm" className="text-neutral-500">
              Drafts started
            </Eyebrow>
            <BarChart
              label={`Drafts started each hour on ${dayLabel(sel.day)}`}
              height={130}
              labels={hourLabels}
              tick={hourTick}
              series={[{ name: "Drafts started", fill: PEOPLE, values: report.hours.map((h) => h.draftsStarted) }]}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <RankedList
                title="Where they drafted"
                rows={report.places.map((p) => [p.place, p.drafts])}
                empty="No drafts."
              />
              <RankedList
                title="Where new visits came from"
                rows={sel.referrers.map((r) => [r.host, r.visits])}
                empty="All direct (no referrer)."
              />
            </div>
          </>
        )}
      </section>

      {people && days.some((d) => d.visitors > 0) && days[0].visitors === 0 && (
        <p className="text-xs text-neutral-500">
          Visitor tracking began {dayLabel(days.find((d) => d.visitors > 0)!.day)}; days before that show accounts and
          games only.
        </p>
      )}
      <section aria-labelledby="table-h" className={`${card} flex flex-col gap-2 p-4 sm:p-5`}>
        <SectionLabel id="table-h">Every day</SectionLabel>
        <AnalyticsDayTable days={days} columns={columns} selected={sel.day} onSelect={onDay} />
      </section>
      <p className="text-2xs text-neutral-500">Built {new Date(report.builtAt).toLocaleString()}.</p>
    </div>
  );
}

const hourName = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "a" : "p"}`;
const pct = (n: number, of: number) => (of > 0 ? `${Math.round((n / of) * 100)}%` : "–");
