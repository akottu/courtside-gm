/**
 * Text without emoji, for notifications: a theme's 🏀 or a 🔥 in a title reads as noise next to the bell's own icon.
 * Removes pictographs, flags, keycaps and the joiners and variation selectors that build them, then tidies the
 * spaces they leave. ©, ® and ™ stay (they count as pictographs but are ordinary text).
 */
// Built with RegExp (the "u" flag isn't allowed in a literal at this TypeScript target).
const EMOJI = new RegExp(
  "(?![©®™])[\\p{Extended_Pictographic}\\u{1F1E6}-\\u{1F1FF}\\u{1F3FB}-\\u{1F3FF}\\u200D\\uFE0E\\uFE0F\\u20E3]",
  "gu",
);

export function withoutEmoji(text: string): string {
  return text
    .replace(EMOJI, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([:,.!?])/g, "$1")
    .trim();
}
