import type { AnalyticsDay } from "@/domain/site/analyticsReport";

const COLUMNS: { key: keyof AnalyticsDay; label: string; title: string }[] = [
  { key: "visitors", label: "Visitors", title: "Browsers that did anything" },
  { key: "signedIn", label: "Signed in", title: "Browsers active while signed in" },
  { key: "newVisitors", label: "New", title: "First-ever visit" },
  { key: "returning", label: "Back", title: "Had been here on an earlier day" },
  { key: "players", label: "Accounts", title: "Accounts that played, chatted or started a game" },
  { key: "signups", label: "Sign-ups", title: "New accounts" },
  { key: "draftsStarted", label: "Drafts", title: "Drafts started" },
  { key: "draftsFinished", label: "Finished", title: "Drafts finished" },
  { key: "games", label: "Games", title: "Games saved by people" },
  { key: "online", label: "Online", title: "Online games started (each side counts)" },
  { key: "groups", label: "Groups", title: "Group drafts started" },
  { key: "chats", label: "Chat", title: "Chat messages" },
  { key: "shares", label: "Shares", title: "Shares, copied links and invites" },
];

/** Every day in the range, newest first; tap a row to see its hours. */
export default function AnalyticsDayTable({
  days,
  selected,
  onSelect,
}: {
  days: AnalyticsDay[];
  selected: string;
  onSelect: (day: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-right text-sm">
        <thead>
          <tr className="text-2xs uppercase tracking-[0.1em] text-neutral-500">
            <th className="py-2 pr-3 text-left font-bold">Day (ET)</th>
            {COLUMNS.map((c) => (
              <th key={c.key} title={c.title} className="px-2 py-2 font-bold">
                {c.label}
              </th>
            ))}
            <th className="py-2 pl-2 font-bold">Phone</th>
          </tr>
        </thead>
        <tbody>
          {[...days].reverse().map((d) => (
            <tr
              key={d.day}
              onClick={() => onSelect(d.day)}
              className={`cursor-pointer border-t border-neutral-900 font-mono hover:bg-neutral-900 ${d.day === selected ? "bg-neutral-900 text-white" : "text-neutral-300"}`}
            >
              <td className="whitespace-nowrap py-2 pr-3 text-left font-sans">
                <button type="button" onClick={() => onSelect(d.day)} className="font-semibold">
                  {dayLabel(d.day)}
                </button>
              </td>
              {COLUMNS.map((c) => (
                <td key={c.key} className="px-2 py-2">
                  {(d[c.key] as number) || <span className="text-neutral-700">0</span>}
                </td>
              ))}
              <td className="py-2 pl-2">{d.phone === null ? "–" : `${Math.round(d.phone * 100)}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "Mon Nov 30". */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
