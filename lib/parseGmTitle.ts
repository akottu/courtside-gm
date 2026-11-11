/**
 * Parse the AI response into a title (1-4 words) and optional reason.
 * Guards against the AI returning reasoning text instead of just the nickname.
 */
export function parseGmTitle(raw: string): { parsedTitle: string | null; parsedReason: string | null } {
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  let candidate = (lines[0] ?? "").replace(/^["']|["'.]$/g, "").trim();

  // If the first line is too long (>30 chars), it's probably reasoning, not a title.
  if (candidate.length > 30) {
    // Sometimes the AI puts the title first then reasoning after a comma/dash/period
    const shortMatch = candidate.match(/^([A-Z][A-Za-z' ]{1,28}?)[\s,.\-—:]/);
    if (shortMatch) {
      candidate = shortMatch[1].trim();
    } else {
      return { parsedTitle: null, parsedReason: null };
    }
  }

  // Must be 1-4 words
  const wordCount = candidate.split(/\s+/).length;
  if (wordCount > 4 || wordCount === 0) {
    return { parsedTitle: null, parsedReason: null };
  }

  const rawReason = lines.length > 1 ? lines.slice(1).join(" ").trim() : null;
  const parsedReason = rawReason?.replace(/^(still fits:|because)\s*/i, "").trim() || null;

  return { parsedTitle: candidate, parsedReason };
}
