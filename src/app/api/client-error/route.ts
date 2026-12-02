import { NextResponse } from "next/server";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";

/**
 * Crashes from players' browsers (src/data/reportError), written to the server
 * logs: in Vercel, Logs → search "[client error]".
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 4000) return new NextResponse(null, { status: 413 });
  try {
    const b = JSON.parse(raw) as Record<string, unknown>;
    const s = (k: string, n: number) => (typeof b[k] === "string" ? (b[k] as string).slice(0, n) : "");
    console.error(
      `[client error] ${s("message", 300)}\n  page: ${s("path", 200)} (${s("where", 40)})\n  browser: ${s("ua", 200)}\n${s("stack", 1500)}`,
    );
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  return new NextResponse(null, { status: 204 });
}
