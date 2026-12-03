import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { modeStatusFor } from "@/server/modeUnlocks";
import { getAdminClient } from "@/server/supabaseAdmin";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const dynamic = "force-dynamic";

/** GET: which modes the caller has open, and how close they are to the rest. */
export async function GET(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    return NextResponse.json({ modes: await modeStatusFor(db, user.id) });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[modes] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
