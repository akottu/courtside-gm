"use client";

import Eyebrow from "@/components/kit/Eyebrow";
/** Small building blocks shared by New game's Online and friend settings. */

export function Label({ children }: { children: React.ReactNode }) {
  return <Eyebrow className="mb-2 text-neutral-400">{children}</Eyebrow>;
}

/** A row of 2–3 large options, each with a one-line hint. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string, string])[];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div className={`grid gap-2 ${options.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"}`}>
        {options.map(([v, title, hint]) => (
          <button
            key={v}
            onClick={() => onChange(v)}
            aria-pressed={value === v}
            className={`min-h-[52px] rounded-xl border px-3.5 py-2.5 text-left transition ${
              value === v
                ? "border-brand-500 bg-brand-selected"
                : "border-neutral-800 bg-surface-sunken hover:border-neutral-600"
            }`}
          >
            <span className={`block text-[15px] font-bold ${value === v ? "text-brand-400" : "text-neutral-100"}`}>
              {title}
            </span>
            <span className="block text-xs leading-snug text-neutral-400">{hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** A compact row of small numeric/text chips (shot clock, group size, CPU tier). */
export function Chips<T extends string | number>({
  label,
  value,
  options,
  onChange,
  render = (v) => String(v),
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
  render?: (v: T) => string;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={String(o)}
            onClick={() => onChange(o)}
            aria-pressed={value === o}
            className={`min-h-11 min-w-0 flex-1 truncate rounded-xl border px-1 text-[13px] font-bold transition ${
              value === o
                ? "border-brand-500 bg-brand-selected text-brand-400"
                : "border-neutral-800 bg-surface-sunken text-neutral-300 hover:border-neutral-600"
            }`}
          >
            {render(o)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ShotClockPicker({
  value,
  options,
  onChange,
}: {
  value: number;
  options: readonly number[];
  onChange: (v: number) => void;
}) {
  return (
    <Chips label="Shot clock · per bid" value={value} options={options} onChange={onChange} render={(s) => `${s}s`} />
  );
}
