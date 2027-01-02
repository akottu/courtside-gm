import { IconText } from "@/components/ui/Icon";

/** A short chip after a player's name: Full GM's impact multiplier, One-Man Show's ×2 / ×0.5. */
export type PlayerNote = { text: string; tone: "star" | "costar" | "plain" | "dim" };

export default function NoteChip({ note }: { note: PlayerNote }) {
  return (
    <span
      className={`shrink-0 rounded px-1 py-px font-num text-4xs font-bold leading-none ${
        note.tone === "star"
          ? "bg-brand-400/20 text-brand-300"
          : note.tone === "costar"
            ? "bg-brand-400/10 text-brand-400/90"
            : note.tone === "plain"
              ? "bg-panel-strong/60 text-ink-body"
              : "bg-panel-raised text-ink-faint"
      }`}
    >
      <IconText text={note.text} />
    </span>
  );
}
