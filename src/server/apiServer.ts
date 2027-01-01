import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Shared by the /api/match and /api/group routes. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * A bid amount from a request body. Only a real number counts: null, true, [] or
 * "5" are invalid (NaN, which the bid checks reject), not read as $0 or $1.
 */
export function bidAmountOf(value: unknown): number {
  return typeof value === "number" ? value : NaN;
}

export async function authedUser(db: SupabaseClient, request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "Sign in first.");
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Your session expired. Sign in again.");
  return data.user;
}

/**
 * The signed-in caller when the request carries a token, or null for a visitor with none (a route open to guests).
 * A token that's there but expired is still a 401: the browser should refresh it, not be treated as a guest.
 */
export async function optionalUser(db: SupabaseClient, request: Request) {
  if (!request.headers.get("authorization")) return null;
  return authedUser(db, request);
}

/** Signed in AND listed in the `admins` table, or a 401/403 HttpError. */
export async function requireAdmin(db: SupabaseClient, request: Request) {
  const user = await authedUser(db, request);
  if (!(await isAdminUser(db, user.id))) throw new HttpError(403, "Not an admin.");
  return user;
}

/** Whether this account is in the `admins` table. */
export async function isAdminUser(db: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await db.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/**
 * Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`. Returns an error
 * response when the request isn't from Vercel Cron, or null when it is. A
 * missing CRON_SECRET is a misconfiguration and refuses every request rather
 * than leaving the job open to anyone.
 */
export function cronAuthError(request: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not set." }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export async function displayName(db: SupabaseClient, userId: string): Promise<string> {
  const { data } = await db.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  return (data?.display_name as string | undefined) || "GM";
}
