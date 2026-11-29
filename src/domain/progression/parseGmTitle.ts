/**
 * Parse the AI response into a title (1-4 words) and optional reason.
 * Guards against the AI returning reasoning text instead of just the nickname.
 */
export function parseGmTitle(raw: string): { parsedTitle: string | null; parsedReason: string | null } {
  const lines = raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  // Strip wrapping quotes and a trailing period, however many there are ("The Architect." → The Architect).
  let candidate = (lines[0] ?? "").replace(/^["'\s]+|["'.\s]+$/g, "").trim();

  // If the first line is too long (>30 chars), it's probably reasoning, not a title.
  if (candidate.length > 30) {
    // Sometimes the AI puts the title first, then reasoning after a comma, dash, colon or
    // period: keep everything before that mark ("The Architect, because…" → The Architect).
    const shortMatch = candidate.match(/^([A-Z][A-Za-z' ]{1,28}?)\s*(?:[,.:—–]|-\s)/);
    if (shortMatch) {
      candidate = shortMatch[1].trim();
    } else {
      return { parsedTitle: null, parsedReason: null };
    }
  }

  // Must be 1-4 words
  const wordCount = candidate.split(/\s+/).filter(Boolean).length;
  if (wordCount > 4 || wordCount === 0) {
    return { parsedTitle: null, parsedReason: null };
  }

  // Parse the reason line — must be a short, clean sentence (not AI reasoning).
  let parsedReason: string | null = null;
  if (lines.length > 1) {
    let reason = lines[1].trim(); // Only use the second line, not all remaining lines
    reason = reason.replace(/^(still fits:|because)\s*/i, "").trim();

    // Reject if it looks like AI reasoning / meta-commentary
    const looksLikeReasoning =
      reason.length > 100 || // Way too long
      reason.split(/\s+/).length > 20 || // More than 20 words
      /keeping to|distinctive style|1-3 words|format:|actually,/i.test(reason) || // Meta-commentary
      /\bi chose\b|\bi picked\b|\blet me\b|\bhere'?s\b/i.test(reason) || // AI self-reference
      reason.includes(candidate); // Repeats the title — probably reasoning

    if (!looksLikeReasoning && reason.length > 5) {
      // Capitalize first letter
      parsedReason = reason.charAt(0).toUpperCase() + reason.slice(1);
      // Ensure it ends with a period
      if (!/[.!]$/.test(parsedReason)) parsedReason += ".";
    }
  }

  return { parsedTitle: candidate, parsedReason };
}
