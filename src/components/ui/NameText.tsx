import type { CSSProperties } from "react";
import { nameLetters, nameStyle } from "@/domain/progression/nameColors";
import type { Tier } from "@/domain/progression/cosmeticTiers";

/**
 * A GM's name in their name color at its tier (src/domain/progression/nameColors): one style for most, or a color
 * per letter (a Premium name at tier I). In the username style (font-username).
 */
export default function NameText({
  text,
  color,
  tier,
  as: Tag = "span",
  className,
  style,
}: {
  text: string | null | undefined;
  color: string | undefined;
  tier?: Tier;
  as?: "span" | "p";
  className?: string;
  style?: CSSProperties;
}) {
  const shown = text ?? "";
  const cls = `font-username ${className ?? ""}`;
  const letters = nameLetters(color, tier, shown);
  if (!letters)
    return (
      <Tag className={cls} style={{ ...style, ...nameStyle(color, tier) }}>
        {shown}
      </Tag>
    );
  return (
    <Tag className={cls} style={style}>
      {Array.from(shown).map((ch, i) => (
        <span key={i} style={{ color: letters[i] }}>
          {ch}
        </span>
      ))}
    </Tag>
  );
}
