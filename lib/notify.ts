import "server-only";
import { getAdminClient } from "@/lib/supabaseAdmin";

/**
 * Fire-and-forget: insert an in-app notification for a user.
 * Safe to call from any server-side route; silently no-ops if the
 * table isn't there yet or the insert fails.
 */
export function notify(userId: string, type: string, title: string, body?: string | null, link?: string | null): void {
  const db = getAdminClient();
  if (!db || !userId) return;
  void db
    .from("in_app_notifications")
    .insert({ user_id: userId, type, title, body: body ?? null, link: link ?? null })
    .then(null, () => {});
}

/**
 * Notify multiple users at once (e.g. all tournament entrants).
 */
export function notifyMany(
  userIds: string[],
  type: string,
  title: string,
  body?: string | null,
  link?: string | null,
): void {
  const db = getAdminClient();
  if (!db || userIds.length === 0) return;
  const rows = userIds.map((uid) => ({
    user_id: uid,
    type,
    title,
    body: body ?? null,
    link: link ?? null,
  }));
  void db
    .from("in_app_notifications")
    .insert(rows)
    .then(null, () => {});
}
