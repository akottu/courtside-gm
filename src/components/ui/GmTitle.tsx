/**
 * A GM's title (the AI-given nickname, "SWEEP SURGEON") under their name in a standings row. Rows can sit on the
 * GM's banner (RowHeader), which may be light, striped or bright, so the title is a light gray with a dark halo
 * that keeps it readable on any of them.
 */
export default function GmTitle({ title }: { title: string }) {
  return (
    <span className="truncate font-nickname text-3xs font-bold uppercase tracking-wide text-neutral-200 text-halo">
      {title}
    </span>
  );
}
