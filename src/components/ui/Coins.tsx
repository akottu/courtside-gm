import Icon from "./Icon";

/**
 * A coin amount, the way the header shows a balance: the coin mark and the
 * number in the coin color. `per="hr"` makes it a rate.
 */
export default function Coins({ amount, per, className = "" }: { amount: number; per?: "hr"; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-0.5 whitespace-nowrap font-mono font-bold text-brand-400 ${className}`}
    >
      <Icon name="toll" />
      {amount.toLocaleString()}
      {per && <span className="font-sans font-semibold text-brand-400/70">/{per}</span>}
      <span className="sr-only"> coins{per ? " an hour" : ""}</span>
    </span>
  );
}
