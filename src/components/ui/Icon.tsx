import type { IconName } from "./iconPaths";
import { ICON_SPRITE } from "./iconSprite";
import { iconForEmoji } from "./emojiIcons";

export type { IconName };

/**
 * A Material Symbol (Outlined, weight 700) as SVG. It's 1em square and takes
 * the text colour, so it drops in wherever an emoji sat in a line of text;
 * size and colour it with text classes. The shapes come from one cached sprite
 * file (public/icons, scripts/data/build-icon-sprite.ts), not from the page's
 * JavaScript.
 */
export default function Icon({
  name,
  className = "",
  title,
  style,
}: {
  name: IconName;
  className?: string;
  title?: string;
  style?: React.CSSProperties;
}) {
  return (
    // No viewBox here: each symbol in the sprite carries its own, and fills this 1em box.
    <svg
      width="1em"
      height="1em"
      fill="currentColor"
      className={`inline-block shrink-0 align-[-0.14em] ${className}`}
      style={style}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <use href={`${ICON_SPRITE}#${name}`} />
    </svg>
  );
}

/**
 * The icon for an emoji the game's data still carries (modes, traits,
 * missions…), so text that's copied or shared keeps its emoji while the
 * screen shows the icon. Falls back to the emoji if there's no match.
 */
export function EmojiIcon({
  emoji,
  className = "",
  title,
  style,
}: {
  emoji: string;
  className?: string;
  title?: string;
  style?: React.CSSProperties;
}) {
  const name = iconForEmoji(emoji);
  if (!name)
    return (
      <span className={className} style={style}>
        {emoji}
      </span>
    );
  return <Icon name={name} className={className} title={title} style={style} />;
}

/** Symbols (not emoji) that read better as icons on screen. */
const SYMBOL_ICONS: Record<string, IconName> = {
  "✓": "check",
  "✗": "close",
  "✕": "close",
  "▲": "keyboard_arrow_up",
  "▴": "keyboard_arrow_up",
  "▼": "keyboard_arrow_down",
  "▾": "keyboard_arrow_down",
  "→": "arrow_forward",
  "←": "arrow_back",
  "↩": "replay",
  "↻": "refresh",
  "⌫": "backspace",
};

// Any emoji (with its variation selector) or one of the symbols above.
const SPLIT = new RegExp("(\\p{Extended_Pictographic}\\uFE0F?|[✓✗✕▲▴▼▾→←↩↻⌫●○])", "u");

/**
 * Text with its emoji and symbols drawn as icons: "🔥 Gauntlet · Round 3",
 * "Next Round →". For strings built in code (titles, results, statuses);
 * the string itself keeps the emoji for anywhere it's copied or shared.
 */
export function IconText({ text, className = "" }: { text: string; className?: string }) {
  const parts = text.split(SPLIT).filter((p) => p !== "");
  return (
    <span className={className}>
      {parts.map((p, i) => {
        if (p === "●" || p === "○") {
          return (
            <span
              key={i}
              aria-hidden
              className={`inline-block h-[0.6em] w-[0.6em] rounded-full align-[0.05em] ${p === "●" ? "bg-current" : "border-[0.12em] border-current"}`}
            />
          );
        }
        const name = SYMBOL_ICONS[p] ?? (SPLIT.test(p) ? iconForEmoji(p) : null);
        if (name) return <Icon key={i} name={name} />;
        return p;
      })}
    </span>
  );
}
