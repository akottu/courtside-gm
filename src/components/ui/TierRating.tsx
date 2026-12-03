import { tierText } from "./tierStyle";

/** A player rating in its tier's metal. `shine` for one or a few at once, not long lists. */
export default function TierRating({
  rating,
  shown = rating,
  shine = false,
  className = "",
}: {
  /** The rating that picks the color. */
  rating: number;
  /** What to print, if not the rating itself (a rating with its penalty, say). */
  shown?: React.ReactNode;
  shine?: boolean;
  className?: string;
}) {
  const t = tierText(rating, shine);
  // The metal sits on an inner inline span so it spans the digits, not a wider grid or table cell.
  return (
    <span className={className}>
      <span className={t.className} style={t.style}>
        {shown}
      </span>
    </span>
  );
}
