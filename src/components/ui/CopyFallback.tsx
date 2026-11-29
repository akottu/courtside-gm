"use client";

/**
 * When the clipboard is blocked: the text in a read-only field, selected on
 * focus, so the player can copy it themselves.
 */
export default function CopyFallback({ text, label = "Copy this" }: { text: string; label?: string }) {
  return (
    <label className="flex w-full flex-col gap-1 text-left text-xs text-neutral-400">
      {label}
      <input
        readOnly
        autoFocus
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-[16px] text-white"
      />
    </label>
  );
}
