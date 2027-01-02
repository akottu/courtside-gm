import Eyebrow from "@/components/kit/Eyebrow";
/** A short ranked list (name and count), the top eight. */
export default function RankedList({ title, rows, empty }: { title: string; rows: [string, number][]; empty: string }) {
  return (
    <div>
      <Eyebrow size="sm" className="mb-1.5 text-ink-faint">
        {title}
      </Eyebrow>
      {rows.length === 0 ? (
        <p className="text-xs text-ink-faint">{empty}</p>
      ) : (
        <ul className="flex flex-col">
          {rows.slice(0, 8).map(([name, n]) => (
            <li key={name} className="flex justify-between border-b border-line-faint py-1.5 text-sm last:border-0">
              <span className="truncate text-ink-body">{name}</span>
              <span className="font-num text-ink">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
