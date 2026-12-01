/** A short ranked list (name and count), the top eight. */
export default function RankedList({ title, rows, empty }: { title: string; rows: [string, number][]; empty: string }) {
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
