import Icon from "./Icon";

/**
 * A coin amount, the way the header shows a balance: the coin mark and the
 * number in the coin color. `per="hr"` makes it a rate, `plus` a reward (+100). Plain inline text (not
 * inline-flex): a flex box sits on its first item's baseline, the icon's, which
 * lifted the number above the words around it.
 */
export default function Coins({
  amount,
  per,
  plus = false,
  className = "",
}: {
  amount: number;
  per?: "hr";
  /** A reward: "+" before the coin mark. */
  plus?: boolean;
  className?: string;
}) {
  return (
    <span className={`whitespace-nowrap font-coins font-bold text-brand-400 ${className}`}>
      {plus && "+"}
      <Icon name="toll" className="mr-0.5" />
      {amount.toLocaleString()}
      {per && <span className="font-sans font-semibold text-brand-400/70">/{per}</span>}
      <span className="sr-only"> coins{per ? " an hour" : ""}</span>
    </span>
  );
}
