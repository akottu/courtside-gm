import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  modeItem,
  modesPlayedBefore,
  modeStatuses,
  modeUnlock,
  type ModePlays,
  type ModeStatus,
} from "@/domain/progression/modeUnlocks";
import { HttpError } from "./apiServer";

/** What a player has played: saved games by mode, rated games by format. */
export async function loadModePlays(db: SupabaseClient, userId: string): Promise<ModePlays> {
  const [games, ratings] = await Promise.all([
    db.from("games").select("mode").eq("user_id", userId).limit(20_000),
    db.from("ratings").select("format, wins, losses").eq("user_id", userId),
  ]);
  if (games.error) throw new Error(`games: ${games.error.message}`);
  if (ratings.error) throw new Error(`ratings: ${ratings.error.message}`);
  const saved: Record<string, number> = {};
  for (const g of games.data ?? []) {
    const m = (g.mode as string | null) ?? "cpu";
    saved[m] = (saved[m] ?? 0) + 1;
  }
  const rated: Record<string, number> = {};
  for (const r of ratings.data ?? []) rated[r.format as string] = Number(r.wins) + Number(r.losses);
  return { saved, rated };
}

/** Set once keepPlayedModes has been through everyone (until then, played modes count as kept). */
let keptForEveryone = false;

/** Every mode's status for a player (src/domain/progression/modeUnlocks). */
export async function modeStatusFor(db: SupabaseClient, userId: string): Promise<ModeStatus[]> {
  const [plays, { data: profile, error }, kept] = await Promise.all([
    loadModePlays(db, userId),
    db.from("profiles").select("purchased_cosmetics").eq("id", userId).single(),
    keptForEveryone
      ? Promise.resolve(true)
      : db
          .from("one_time_updates")
          .select("id")
          .eq("id", KEEP_PLAYED_MODES_ID)
          .maybeSingle()
          .then((r) => Boolean(r.data)),
  ]);
  if (error) throw new Error(`profile: ${error.message}`);
  keptForEveryone = kept;
  const owned = (profile?.purchased_cosmetics as string[] | null) ?? [];
  return modeStatuses(plays, kept ? owned : [...owned, ...modesPlayedBefore(plays).map(modeItem)]);
}

/** Throws 403 unless the player has `modeId` open. */
export async function requireModeOpen(db: SupabaseClient, userId: string, modeId: string): Promise<void> {
  const m = modeUnlock(modeId);
  if (!m || !m.after) return;
  const s = (await modeStatusFor(db, userId)).find((x) => x.id === modeId);
  if (s && !s.unlocked) {
    throw new HttpError(
      403,
      `${m.name} is locked: play ${s.afterName} to unlock it, or buy it on your profile's Modes tab.`,
    );
  }
}

/** Recorded once everyone's already-played modes are kept open. */
export const KEEP_PLAYED_MODES_ID = "2026-12-02-keep-played-modes";

/**
 * Once, when unlocking came in: every account keeps the modes it had already
 * played (added to purchased_cosmetics as "mode:<id>", as if bought). Safe to
 * re-run; it marks itself done when it gets through everyone.
 */
export async function keepPlayedModes(db: SupabaseClient, deadline: number): Promise<string[]> {
  const { data: done } = await db.from("one_time_updates").select("id").eq("id", KEEP_PLAYED_MODES_ID).maybeSingle();
  if (done) return [];
  const log: string[] = [];
  const { data: people, error } = await db.from("profiles").select("id, purchased_cosmetics").limit(10_000);
  if (error) throw new Error(`profiles: ${error.message}`);
  for (const p of people ?? []) {
    if (Date.now() > deadline) return [...log, "keep played modes: out of time, continues next pass"];
    const owned = (p.purchased_cosmetics as string[] | null) ?? [];
    const add = modesPlayedBefore(await loadModePlays(db, p.id as string))
      .map(modeItem)
      .filter((item) => !owned.includes(item));
    if (add.length === 0) continue;
    // Read again just before writing, so a purchase made meanwhile isn't lost.
    const { data: fresh } = await db.from("profiles").select("purchased_cosmetics").eq("id", p.id).single();
    const now = (fresh?.purchased_cosmetics as string[] | null) ?? owned;
    const { error: writeError } = await db
      .from("profiles")
      .update({ purchased_cosmetics: [...now, ...add.filter((item) => !now.includes(item))] })
      .eq("id", p.id);
    if (writeError) throw new Error(`profiles: ${writeError.message}`);
    log.push(`kept ${add.length} modes for ${p.id}`);
  }
  await db.from("one_time_updates").insert({ id: KEEP_PLAYED_MODES_ID });
  return [...log.slice(0, 5), `keep played modes: done (${log.length} accounts)`];
}
