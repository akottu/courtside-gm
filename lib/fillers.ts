/**
 * Filler accounts that /api/cron/backfill posts to the daily and weekly boards
 * when too few people have played. They must match supabase/bot-profiles.sql.
 *
 * Fillers only exist to make a board look alive. Once real players fill the
 * paid slots, fillers drop off; when partly full, only enough fillers to reach
 * the slot count stay, so they never push a real player out of a coin spot.
 */

export const FILLER_IDS: ReadonlySet<string> = new Set([
  "b0100000-0000-0000-0000-000000000001",
  "b0100000-0000-0000-0000-000000000002",
  "b0100000-0000-0000-0000-000000000003",
  "b0100000-0000-0000-0000-000000000004",
  "b0100000-0000-0000-0000-000000000005",
]);

export function isFiller(userId: string): boolean {
  return FILLER_IDS.has(userId);
}

/** Older filler profiles were named "bot-xxx"; never show that prefix. */
export function cleanFillerName(userId: string, name: string): string {
  return isFiller(userId) ? name.replace(/^bot-/i, "") : name;
}

/**
 * Keep every real player, plus only as many fillers as needed to reach
 * `slots`. Fillers that stay are the best-ranked ones; original order is kept.
 */
export function trimFillers<T>(rows: T[], getId: (row: T) => string, slots: number): T[] {
  const humans = rows.filter((r) => !isFiller(getId(r))).length;
  let fillersLeft = Math.max(0, slots - humans);
  return rows.filter((r) => {
    if (!isFiller(getId(r))) return true;
    if (fillersLeft > 0) {
      fillersLeft--;
      return true;
    }
    return false;
  });
}
