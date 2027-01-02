"use client";

/**
 * A setting this browser keeps, as a card: its name, a note on the current choice, and the choices side by side (one
 * radio group). The effects setting and light or dark are each one.
 */
export default function DeviceSetting<T extends string>({
  id,
  title,
  note,
  choices,
  labels,
  value,
  onChange,
}: {
  /** The heading's id, which names the radio group. */
  id: string;
  title: string;
  note: string;
  choices: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (choice: T) => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-panel/60 px-4 py-3">
      <div className="min-w-0">
        <p id={id} className="text-sm font-semibold text-ink">
          {title}
        </p>
        <p className="text-2xs text-ink-faint">{note}</p>
      </div>
      <div
        role="radiogroup"
        aria-labelledby={id}
        className="grid gap-1 rounded-lg bg-black/30 p-1"
        style={{ gridTemplateColumns: `repeat(${choices.length}, minmax(0, 1fr))` }}
      >
        {choices.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value === c}
            onClick={() => onChange(c)}
            className={`min-h-9 rounded-md px-2 text-xs font-semibold transition ${
              value === c ? "bg-accent-fill/20 text-accent-soft" : "text-ink-muted hover:text-ink-soft"
            }`}
          >
            {labels[c]}
          </button>
        ))}
      </div>
    </div>
  );
}
