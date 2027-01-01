import type { RosterStat } from "./RosterTabs";

/**
 * A roster tab's numbers: money left, spots filled and power. A mode without money shows its own figure in the
 * money's place (You Cut, I Choose: the side's role) or nothing (Snake Draft, whose picks are the spots); power is a
 * dash before the side has anyone.
 */
export function rosterTabStats({
  money,
  figure,
  filled,
  spots,
  power,
  mine,
}: {
  money: number;
  /** In place of the money, in a mode without any: [value, label], or null for nothing. */
  figure?: readonly [string, string] | null;
  filled: number;
  spots: number;
  power: number | null;
  /** Your tab: money in the brand colour, as in the header. */
  mine: boolean;
}): RosterStat[] {
  const first: RosterStat[] =
    figure === null
      ? []
      : figure
        ? [{ label: figure[1], value: figure[0], valueClass: "font-num font-bold text-neutral-100" }]
        : [
            {
              label: "Left",
              value: `$${money}`,
              valueClass: `font-money font-bold ${mine ? "text-brand-400" : "text-neutral-100"}`,
            },
          ];
  return [
    ...first,
    { label: "Spots", value: `${filled}/${spots}`, valueClass: "font-num font-bold text-neutral-100" },
    {
      label: "Power",
      value: power === null ? "–" : power.toFixed(1),
      valueClass: "font-power font-bold text-neutral-100",
    },
  ];
}
