import { isCentury } from "@/domain/modes/franchise";

/**
 * A Franchise team's power. In Triple Digits (100 or more, isCentury) it burns: fire colors with a glow pulsing
 * behind it. Below 100 it's plain, in whatever `plainClass` says.
 */
export default function CenturyPower({
  power,
  className = "",
  plainClass = "",
}: {
  power: number;
  className?: string;
  plainClass?: string;
}) {
  const shown = power.toFixed(1);
  if (!isCentury(power)) return <span className={`${className} ${plainClass}`}>{shown}</span>;
  return (
    <span className={`relative inline-block ${className}`} title="Triple Digits: 100+ power">
      <span aria-hidden className="century-glow pointer-events-none absolute inset-0">
        {shown}
      </span>
      <span className="century-text relative">{shown}</span>
    </span>
  );
}
