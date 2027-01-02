"use client";

import { useState } from "react";
import { DEFAULT_NUMBER, isJerseyNumber } from "@/domain/progression/jerseyKits";

/**
 * The GM's own number, on every Colors, Teams and Premium jersey: free to change any time. Saved when it's a real
 * number (0 to 99, or 00) and the field loses focus or Enter is pressed.
 */
export default function JerseyNumberField({
  number,
  busy,
  onSave,
}: {
  number: string | undefined;
  busy: boolean;
  onSave: (number: string) => void;
}) {
  const saved = number ?? DEFAULT_NUMBER;
  const [draft, setDraft] = useState(saved);
  const valid = isJerseyNumber(draft);
  const save = () => {
    if (valid && draft !== saved) onSave(draft);
    else if (!valid) setDraft(saved);
  };
  return (
    <label className="mt-3 flex items-center gap-2 text-2xs text-ink-muted">
      Your number
      <input
        value={draft}
        inputMode="numeric"
        maxLength={2}
        disabled={busy}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
        }}
        aria-invalid={!valid}
        className="w-14 rounded-lg border border-line-strong bg-panel-deep px-2 py-1 text-center text-[16px] font-bold text-ink focus:border-accent-line focus:outline-none aria-[invalid=true]:border-danger-line"
      />
      <span className="text-ink-dim">On your Colors, Teams and Premium jerseys. Free to change.</span>
    </label>
  );
}
