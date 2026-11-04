import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import playersData from "@/data/players.json";
import { authedUser, displayName, HttpError } from "@/lib/apiServer";
import { CATEGORIES } from "@/lib/categories";
import {
  allPassList,
  createGroupDraft,
  GROUP_MAX,
  GROUP_MIN,
  groupRatingChanges,
  maxGroupSize,
  playBracket,
  resolveGroupDraft,
  validateGroupList,
  type GroupLine,
  type GroupState,
} from "@/lib/groupDraft";
import { ASYNC_LOBBY_MS, ELO_START, FORFEIT_AFTER_MS, LIVE_LIST_MINUTES, LIVE_LOBBY_MS, makeJoinCode } from "@/lib/pvp";
import { withSeed } from "@/lib/pvpEngine";
import { getAdminClient } from "@/lib/supabaseAdmin";
import type { CategoryId, Player } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";

// Group matches. Same model as /api/match: every write is checked and made
// here with the service role, lists are readable only by their owner, and
// the draft resolves only once every list is in (or the host forces it after
// 72 hours, treating anyone missing as passing on everyone).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLAYERS = playersData as Player[];
const MAX_RETRIES = 5;
const RATING_FORMAT = "group";

type Body =
  | { op: "create"; category: string; size: number; visibility?: string; pace?: string }
  | { op: "quick"; category?: string | null; size: number; pace?: string }
  | { op: "join"; id: string }
  | { op: "leave"; id: string }
  | { op: "start"; id: string }
  | { op: "cancel"; id: string }
  | { op: "list"; id: string; bids: unknown }
  | { op: "force"; id: string };

interface GroupRow {
  id: string;
  code: string;
  category: CategoryId;
  size: number;
  host_id: string;
  status: "waiting" | "active" | "done" | "cancelled";
  pace: "async" | "live";
  list_deadline: string | null;
  state: GroupState | null;
  version: number;
  last_move_at: string;
}
interface MemberRow {
  user_id: string;
  name: string;
  submitted: boolean;
  joined_at: string;
}

async function load(db: SupabaseClient, id: string) {
  if (typeof id !== "string" || id.length > 64) throw new HttpError(400, "Bad match id.");
  const { data, error } = await db.from("group_matches").select("*").eq("id", id).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(404, "Match not found.");
  const { data: members } = await db
    .from("group_members")
    .select("user_id, name, submitted, joined_at")
    .eq("match_id", id)
    .order("joined_at", { ascending: true });
  return { match: data as GroupRow, members: (members ?? []) as MemberRow[] };
}

async function seedOf(db: SupabaseClient, id: string): Promise<string> {
  const { data } = await db.from("group_secrets").select("seed").eq("match_id", id).maybeSingle();
  if (!data) throw new HttpError(500, "Match is missing its seed.");
  return data.seed as string;
}

async function write(db: SupabaseClient, match: GroupRow, patch: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await db
    .from("group_matches")
    .update({ ...patch, version: match.version + 1, last_move_at: new Date().toISOString() })
    .eq("id", match.id)
    .eq("version", match.version)
    .select("id");
  if (error) throw new HttpError(500, error.message);
  return (data ?? []).length === 1;
}

/** Starts the draft with whoever has joined, in join order. */
async function start(db: SupabaseClient, match: GroupRow, members: MemberRow[]): Promise<boolean> {
  const seed = await seedOf(db, match.id);
  const state = withSeed(seed, () =>
    createGroupDraft(match.category, PLAYERS, members.map((m) => ({ userId: m.user_id, name: m.name })))
  );
  // Live groups get a clock on the lists; async groups take their time.
  const list_deadline = match.pace === "live" ? new Date(Date.now() + LIVE_LIST_MINUTES * 60_000).toISOString() : null;
  return write(db, match, { status: "active", state, size: members.length, list_deadline });
}

/** Plays the draft and the bracket once every list is in (or forced), then rates it. */
async function resolve(db: SupabaseClient, match: GroupRow, members: MemberRow[], force: boolean): Promise<void> {
  const state = match.state;
  if (match.status !== "active" || !state) return;
  if (!force && !members.every((m) => m.submitted)) return;
  const { data: rows } = await db.from("group_lists").select("user_id, list").eq("match_id", match.id);
  const lists: GroupLine[][] = state.seats.map(
    (seat) => ((rows ?? []).find((r) => r.user_id === seat.userId)?.list as GroupLine[] | undefined) ?? allPassList(state)
  );
  const seed = await seedOf(db, match.id);
  const { final, results } = withSeed(seed, () => {
    const final = resolveGroupDraft(state, lists);
    return { final, results: playBracket(final) };
  });
  if (!(await write(db, match, { status: "done", state: final, results }))) return; // someone else resolved it

  const ids = final.seats.map((s) => s.userId);
  const { data: current } = await db
    .from("ratings")
    .select("user_id, rating, wins, losses")
    .eq("format", RATING_FORMAT)
    .in("user_id", ids);
  const cur = (id: string) =>
    (current ?? []).find((r) => r.user_id === id) ?? { rating: ELO_START, wins: 0, losses: 0 };
  const changes = groupRatingChanges(results, (seat) => cur(ids[seat]).rating as number);
  const upserts = ids.map((id, seat) => {
    const c = cur(id);
    const won = results.champion === seat;
    return {
      user_id: id,
      format: RATING_FORMAT,
      rating: (c.rating as number) + changes[seat],
      wins: (c.wins as number) + (won ? 1 : 0),
      losses: (c.losses as number) + (won ? 0 : 1),
      updated_at: new Date().toISOString(),
    };
  });
  const { error } = await db.from("ratings").upsert(upserts, { onConflict: "user_id,format" });
  if (error) console.warn("[group] couldn't update ratings:", error.message);
  for (let seat = 0; seat < ids.length; seat++) {
    await db
      .from("group_members")
      .update({ place: results.place[seat], rating_change: changes[seat] })
      .eq("match_id", match.id)
      .eq("user_id", ids[seat]);
  }
}

async function handle(db: SupabaseClient, userId: string, body: Body): Promise<Record<string, unknown>> {
  switch (body.op) {
    case "create": {
      const category = CATEGORIES.find((c) => c.id === body.category);
      if (!category) throw new HttpError(400, "Unknown game type.");
      const size = Number(body.size);
      const cap = maxGroupSize(category.id, PLAYERS);
      if (!Number.isInteger(size) || size < GROUP_MIN || size > Math.min(GROUP_MAX, cap)) {
        throw new HttpError(400, `${category.name} supports ${GROUP_MIN} to ${cap} GMs.`);
      }
      const name = await displayName(db, userId);
      const visibility = body.visibility === "public" ? "public" : "private";
      const pace = body.pace === "live" ? "live" : "async";
      for (let attempt = 0; attempt < 4; attempt++) {
        const { data, error } = await db
          .from("group_matches")
          .insert({ code: makeJoinCode(), category: category.id, size, visibility, pace, host_id: userId, host_name: name })
          .select("id, code")
          .single();
        if (error?.code === "23505") continue;
        if (error || !data) throw new HttpError(500, error?.message ?? "Couldn't create the match.");
        const secret = await db.from("group_secrets").insert({ match_id: data.id, seed: randomUUID() });
        const member = await db.from("group_members").insert({ match_id: data.id, user_id: userId, name });
        if (secret.error || member.error) {
          await db.from("group_matches").delete().eq("id", data.id);
          throw new HttpError(500, (secret.error ?? member.error)!.message);
        }
        return { id: data.id, code: data.code };
      }
      throw new HttpError(500, "Couldn't create the match. Try again.");
    }

    case "quick": {
      const pace = body.pace === "live" ? "live" : "async";
      const size = Number(body.size);
      if (body.category && !CATEGORIES.some((c) => c.id === body.category)) throw new HttpError(400, "Unknown game type.");
      const since = new Date(Date.now() - (pace === "live" ? LIVE_LOBBY_MS : ASYNC_LOBBY_MS)).toISOString();
      let q = db
        .from("group_matches")
        .select("id")
        .eq("status", "waiting")
        .eq("visibility", "public")
        .eq("pace", pace)
        .eq("size", size)
        .neq("host_id", userId)
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(5);
      if (body.category) q = q.eq("category", body.category);
      const { data: open } = await q;
      for (const row of open ?? []) {
        try {
          const joined = await handle(db, userId, { op: "join", id: row.id as string });
          return { ...joined, joined: true };
        } catch {
          // Full or started by now; try the next one.
        }
      }
      const fits = CATEGORIES.filter((c) => maxGroupSize(c.id, PLAYERS) >= size);
      const category = body.category ?? fits[Math.floor(Math.random() * fits.length)].id;
      const created = await handle(db, userId, { op: "create", category, size, visibility: "public", pace });
      return { ...created, joined: false };
    }

    case "join": {
      const { match, members } = await load(db, body.id);
      if (members.some((m) => m.user_id === userId)) return { id: match.id };
      if (match.status !== "waiting") throw new HttpError(400, "This draft has already started.");
      if (members.length >= match.size) throw new HttpError(400, "This match is full.");
      const ins = await db.from("group_members").insert({ match_id: match.id, user_id: userId, name: await displayName(db, userId) });
      if (ins.error && ins.error.code !== "23505") throw new HttpError(500, ins.error.message);
      // Bump the version so everyone's lobby refreshes, and start once full.
      for (let i = 0; i < MAX_RETRIES; i++) {
        const fresh = await load(db, body.id);
        if (fresh.match.status !== "waiting") break;
        if (fresh.members.length > fresh.match.size) {
          // Lost a race for the last seat: take ourselves back out.
          await db.from("group_members").delete().eq("match_id", match.id).eq("user_id", userId);
          throw new HttpError(400, "This match just filled up.");
        }
        const ok =
          fresh.members.length === fresh.match.size
            ? await start(db, fresh.match, fresh.members)
            : await write(db, fresh.match, {});
        if (ok) break;
      }
      // The host may have started the draft between our join and now.
      const after = await load(db, body.id);
      if (after.match.state && !after.match.state.seats.some((seat) => seat.userId === userId)) {
        await db.from("group_members").delete().eq("match_id", match.id).eq("user_id", userId);
        throw new HttpError(400, "The draft started just before you joined.");
      }
      return { id: match.id };
    }

    case "leave": {
      const { match } = await load(db, body.id);
      if (match.status !== "waiting") throw new HttpError(400, "You can only leave before the draft starts.");
      if (match.host_id === userId) throw new HttpError(400, "You're the host. Cancel the match instead.");
      await db.from("group_members").delete().eq("match_id", match.id).eq("user_id", userId);
      await write(db, match, {});
      return { ok: true };
    }

    case "start": {
      const { match, members } = await load(db, body.id);
      if (match.host_id !== userId) throw new HttpError(403, "Only the host can start the draft.");
      if (match.status !== "waiting") throw new HttpError(400, "This draft has already started.");
      if (members.length < GROUP_MIN) throw new HttpError(400, `You need at least ${GROUP_MIN} GMs to start.`);
      if (!(await start(db, match, members))) throw new HttpError(409, "Someone just joined. Try again.");
      return { ok: true };
    }

    case "cancel": {
      const { match } = await load(db, body.id);
      if (match.host_id !== userId || match.status !== "waiting") throw new HttpError(400, "Only the host can cancel, before the draft starts.");
      await write(db, match, { status: "cancelled" });
      return { ok: true };
    }

    case "list": {
      const { match, members } = await load(db, body.id);
      const me = members.find((m) => m.user_id === userId);
      if (!me) throw new HttpError(403, "You're not in this match.");
      if (match.status !== "active" || !match.state) throw new HttpError(400, "This match isn't taking lists.");
      if (me.submitted) throw new HttpError(409, "You've already submitted your list.");
      let list: GroupLine[];
      try {
        list = validateGroupList(match.state, body.bids);
      } catch (err) {
        throw new HttpError(400, (err as Error).message);
      }
      const ins = await db.from("group_lists").insert({ match_id: match.id, user_id: userId, list });
      if (ins.error?.code === "23505") throw new HttpError(409, "You've already submitted your list.");
      if (ins.error) throw new HttpError(500, ins.error.message);
      await db.from("group_members").update({ submitted: true }).eq("match_id", match.id).eq("user_id", userId);
      for (let i = 0; i < MAX_RETRIES; i++) {
        const fresh = await load(db, body.id);
        if (fresh.match.status !== "active") break;
        if (!fresh.members.every((m) => m.submitted)) {
          if (await write(db, fresh.match, {})) break; // just announce the submission
          continue;
        }
        await resolve(db, fresh.match, fresh.members, false);
        break;
      }
      return { ok: true };
    }

    case "force": {
      const { match, members } = await load(db, body.id);
      const me = members.find((m) => m.user_id === userId);
      if (!me) throw new HttpError(403, "You're not in this match.");
      if (match.status !== "active") throw new HttpError(400, "This match isn't in progress.");
      if (match.pace === "live") {
        // Live: once the list clock runs out, anyone in the match can call it.
        if (!match.list_deadline || Date.now() < new Date(match.list_deadline).getTime()) {
          throw new HttpError(400, "The clock hasn't run out yet.");
        }
      } else {
        if (!me.submitted) throw new HttpError(403, "Submit your own list first.");
        if (Date.now() - new Date(match.last_move_at).getTime() < FORFEIT_AFTER_MS) {
          throw new HttpError(400, "You can play it out without the missing lists 72 hours after the last submission.");
        }
      }
      await resolve(db, match, members, true);
      return { ok: true };
    }

    default:
      throw new HttpError(400, "Unknown action.");
  }
}

export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Group matches aren't set up on this server yet." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as Body | null;
    if (!body || typeof body !== "object" || typeof (body as { op?: unknown }).op !== "string") {
      throw new HttpError(400, "Bad request.");
    }
    return NextResponse.json(await handle(db, user.id, body));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[group] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
