import type { Audience } from "@/domain/site/analyticsReport";

const AUDIENCES: { id: Audience; label: string }[] = [
  { id: "people", label: "Real users" },
  { id: "ai", label: "AI GMs" },
  { id: "all", label: "Both" },
];

/** Real users, the site's AI GMs, or both. */
export default function AudienceFilter({ value, onChange }: { value: Audience; onChange: (a: Audience) => void }) {
  return (
    <div
      role="group"
      aria-label="Whose activity"
      className="flex w-fit gap-1 rounded-full border border-neutral-800 p-1"
    >
      {AUDIENCES.map((a) => (
        <button
          key={a.id}
          type="button"
          onClick={() => onChange(a.id)}
          aria-pressed={value === a.id}
          className={`min-h-9 rounded-full px-4 text-sm font-semibold ${value === a.id ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-white"}`}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}
