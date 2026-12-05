import { NextResponse } from "next/server";
import { authedUser, HttpError, isAdminUser } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";

/**
 * GET: whether the signed-in player is an admin (in the `admins` table), as
 * { admin }. The browser uses it to keep the admin's own visits out of
 * analytics, so no email has to be written into the code.
 */
export async function GET(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    return NextResponse.json({ admin: await isAdminUser(db, user.id) });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[account/admin] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
