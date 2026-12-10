/**
 * Server-side pieces shared by the group routes (app/api/group): reading and
 * version-checked writing of a group, its seed, and settling a finished
 * group (ratings, places, coins, notifications). Service role only.
 */
import "server-only";
import { groupPlaceCoins, tagTeamCoins } from "@/domain/progression/coins";
import { GROUP_RATING_KEYS } from "@/domain/pvp/groupRatings";
import { isUuid } from "@/domain/ids";
import { HttpError } from "./apiServer";
import { cpuSeatTier, CPU_TIER_IDS, isCpuSeatId, type CpuDifficulty, type CpuTier } from "@/domain/cpu/cpu";
import type { GroupState } from "@/domain/pvp/groupDraft";
import type { GauntletState } from "@/domain/pvp/groupGauntlet";
import { isRatedId, placementRatingChanges, strictByPlace } from "@/domain/pvp/groupRatings";
import { notify } from "./notify";
import { rewardGroup } from "./rewards";
import { ELO_START, type MatchFormat } from "@/domain/pvp/pvp";
import { CPU_START_RATINGS } from "@/domain/pvp/rating";
import type { CategoryId } from "@/domain/types";
import type { SupabaseClient } from "@supabase/supabase-js";

export const MAX_RETRIES = 5;

export type GroupMode = "playoff-run" | "gauntlet" | "sealed-list" | "read-the-room" | "tag-team";

/** The group modes played from sealed lists into a round robin: Sealed List, and Read the Room (median bid wins). */
export const SEALED_GROUP_MODES = ["sealed-list", "read-the-room"] as const;

/**
 * How a group mode is drafted: Sealed List with sealed lists; Read the Room and
 * Tag Team a player at a time (live when asked for, else async); The Cut and
 * Playoff Run as asked. Read the Room used to be sealed lists; games started
 * that way keep their format.
 */
export function groupFormatFor(mode: GroupMode, asked: MatchFormat): MatchFormat {
  if (mode === "sealed-list") return "sealed";
  if (mode === "read-the-room" || mode === "tag-team") return asked === "live" ? "live" : "rounds";
  return asked;
}
export type SealedGroupMode = (typeof SEALED_GROUP_MODES)[number];
export const isSealedGroupMode = (m: unknown): m is SealedGroupMode =>
  (SEALED_GROUP_MODES as readonly unknown[]).includes(m);

export interface GroupRow {
  id: string;
  code: string;
  category: CategoryId;
  size: number;
  host_id: string;
  host_plays: boolean;
  status: "waiting" | "active" | "done" | "cancelled";
  /** "public" lobbies are Online's: they start when full, and nobody runs them. */
  visibility: "private" | "public";
  pace: "async" | "live";
  format: MatchFormat;
  /** Rows from before modes read as a Playoff Run. */
  mode: GroupMode | null;
  list_deadline: string | null;
  round_deadline: string | null;
  custom_deadline: string | null;
  state: GroupState | null;
  gauntlet: GauntletState | null;
  version: number;
  last_move_at: string;
  /** Who's been invited and hasn't taken a seat (src/domain/pvp/groupInvites); null on rows from before invites. */
  invited?: unknown;
}

export interface MemberRow {
  user_id: string;
  name: string;
  submitted: boolean;
  bid_turn: number | null;
  /** Missed bid clocks in a row; the CPU plays the seat at MISSES_TO_TAKEOVER. */
  misses: number;
  /** A CPU seat, or the CPU bidding for a GM until they bid again. */
  cpu: boolean;
  joined_at: string;
  /** Tag Team: the GM's team (0 or 1); null in other modes. */
  team: number | null;
}

export const groupModeOf = (m: Pick<GroupRow, "mode">): GroupMode =>
  m.mode === "gauntlet" || m.mode === "sealed-list" || m.mode === "read-the-room" || m.mode === "tag-team"
    ? m.mode
    : "playoff-run";

/** The tiers a group's CPU seat can play at, weakest first (the same seven as the CPU game). */
export type GroupCpuTier = CpuTier;
export const DEFAULT_GROUP_CPU_TIER: GroupCpuTier = "starter";
export const isGroupCpuTier = (d: unknown): d is GroupCpuTier => (CPU_TIER_IDS as readonly unknown[]).includes(d);

/** A CPU seat's tier, from its user_id. */
export const cpuDifficultyOf = (userId: string): CpuDifficulty => cpuSeatTier(userId);

/** "cpu-<tier>-<uuid>" → "<uuid>". */
export const cpuSeatUuid = (userId: string) =>
  userId.replace(/^cpu-(rookie|pro|starter|all-star|superstar|hall-of-fame|legend|easy|medium|hard)-/, "");

export const isCpuSeat = isCpuSeatId;

export async function loadGroup(db: SupabaseClient, id: string) {
  if (!isUuid(id)) throw new HttpError(400, "Bad match id.");
  const { data, error } = await db.from("group_matches").select("*").eq("id", id).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(404, "Match not found.");
  const { data: members } = await db
    .from("group_members")
    .select("user_id, name, submitted, bid_turn, misses, cpu, joined_at, team")
    .eq("match_id", id)
    .order("joined_at", { ascending: true });
  return { match: data as GroupRow, members: (members ?? []) as MemberRow[] };
}

export async function groupSeedOf(db: SupabaseClient, id: string): Promise<string> {
  const { data } = await db.from("group_secrets").select("seed").eq("match_id", id).maybeSingle();
  if (!data) throw new HttpError(500, "Match is missing its seed.");
  return data.seed as string;
}

/** Writes `patch` if nobody else has written since `match` was read. */
export async function writeGroup(
  db: SupabaseClient,
  match: GroupRow,
  patch: Record<string, unknown>,
): Promise<boolean> {
  const { data, error } = await db
    .from("group_matches")
    .update({ ...patch, version: match.version + 1, last_move_at: new Date().toISOString() })
    .eq("id", match.id)
    .eq("version", match.version)
    .select("id");
  if (error) throw new HttpError(500, error.message);
  return (data ?? []).length === 1;
}

export interface Finisher {
  userId: string;
  /** Finishing place, 1 = best; equal places share. */
  place: number;
  /** The CPU was playing this GM's seat at the end: they can lose rating but not gain it. */
  cpuControlled?: boolean;
  /** The place shown and kept on the member row, if not `place` (a Playoff Run keeps its bracket place). */
  shownPlace?: number;
  /** False for a GM who never actually played (a Gauntlet run that timed out unstarted): no coins. */
  played?: boolean;
  /** Coins for this GM, when the mode pays its own way (The Cut: by rounds survived). Default: by place. */
  coins?: number;
}

const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

/**
 * Settles a finished group, once: rates everyone by place, the people against
 * each other and against any CPU seats (each at its level's rating in the
 * mode), a better place always moving by more (strictByPlace). The CPU
 * levels' own ratings in the mode move too (guests aren't rated). Records
 * everyone's place and change, pays coins and tells everyone how they did.
 */
export async function settleGroup(
  db: SupabaseClient,
  match: GroupRow,
  finishers: Finisher[],
  opts: { ratingKey: string; label: string; winnerName: string },
): Promise<void> {
  const humans = finishers.filter((f) => isRatedId(f.userId));
  // CPU seats count as opponents at their level's rating in this mode, so a game against CPUs is rated too.
  const cpus = finishers.filter((f) => isCpuSeat(f.userId));
  const { data: current } = humans.length
    ? await db
        .from("ratings")
        .select("user_id, rating, wins, losses")
        .eq("format", opts.ratingKey)
        .in(
          "user_id",
          humans.map((h) => h.userId),
        )
    : { data: [] };
  const { data: cpuRows } =
    humans.length && cpus.length
      ? await db.from("cpu_ratings").select("tier, rating").eq("mode", opts.ratingKey)
      : { data: [] };
  const cpuRating = (id: string) => {
    const tier = cpuSeatTier(id);
    return ((cpuRows ?? []).find((r) => r.tier === tier)?.rating as number | undefined) ?? CPU_START_RATINGS[tier];
  };
  const cur = (id: string) =>
    (current ?? []).find((r) => r.user_id === id) ?? { rating: ELO_START, wins: 0, losses: 0 };
  const field = [
    ...humans.map((h) => ({ rating: cur(h.userId).rating as number, place: h.place })),
    ...cpus.map((c) => ({ rating: cpuRating(c.userId), place: c.place })),
  ];
  // Every place moves by its own amount, a better place always by more (strictByPlace).
  const all = strictByPlace(
    placementRatingChanges(field),
    field.map((f) => f.place),
  );
  const changes = all.slice(0, humans.length).map((c, i) => (humans[i].cpuControlled ? Math.min(0, c) : c));
  const cpuChanges = all.slice(humans.length);
  const change = new Map(humans.map((h, i) => [h.userId, changes[i]]));

  if (humans.length >= 1 && field.length >= 2) {
    const best = Math.min(...field.map((f) => f.place));
    const upserts = humans.map((h, i) => {
      const c = cur(h.userId);
      const won = h.place === best;
      return {
        user_id: h.userId,
        format: opts.ratingKey,
        rating: (c.rating as number) + changes[i],
        wins: (c.wins as number) + (won ? 1 : 0),
        losses: (c.losses as number) + (won ? 0 : 1),
        updated_at: new Date().toISOString(),
      };
    });
    const { error } = await db.from("ratings").upsert(upserts, { onConflict: "user_id,format" });
    if (error) console.warn("[group] couldn't update ratings:", error.message);
  }

  // The CPU levels' own ratings in this mode move with their places too, when a person was in the game.
  const cpuAfter = new Map<string, { change: number; after: number }>();
  if (humans.length >= 1 && field.length >= 2) {
    const best = Math.min(...field.map((f) => f.place));
    for (let i = 0; i < cpus.length; i++) {
      const c = cpus[i];
      const before = cpuRating(c.userId);
      cpuAfter.set(c.userId, { change: cpuChanges[i], after: before + cpuChanges[i] });
      const { error } = await db.rpc("bump_cpu_rating", {
        p_mode: opts.ratingKey,
        p_tier: cpuSeatTier(c.userId),
        p_change: cpuChanges[i],
        p_won: c.place === best,
      });
      if (error) console.warn("[group] couldn't move a CPU level's rating:", error.message);
    }
  }

  for (const f of finishers) {
    const cpu = cpuAfter.get(f.userId);
    await db
      .from("group_members")
      .update({
        place: f.shownPlace ?? f.place,
        rating_change: change.get(f.userId) ?? cpu?.change ?? null,
        ...(cpu ? { rating_after: cpu.after } : {}),
      })
      .eq("match_id", match.id)
      .eq("user_id", f.userId);
  }
  // Where each rating ended up, for "1015 → 1000 (−15)" (needs db/schema/05-groups.sql).
  if (humans.length >= 2) {
    for (let i = 0; i < humans.length; i++) {
      const h = humans[i];
      const { error } = await db
        .from("group_members")
        .update({ rating_after: (cur(h.userId).rating as number) + changes[i] })
        .eq("match_id", match.id)
        .eq("user_id", h.userId);
      if (error) {
        console.warn("[group] couldn't record ratings after (run db/schema/05-groups.sql):", error.message);
        break;
      }
    }
  }

  for (const f of humans) {
    // By place, more the bigger the field (CPU seats are GMs to beat too); Tag
    // Team pays each GM on a team. Coins are the same whoever you played.
    const shown = f.shownPlace ?? f.place;
    const coins =
      f.coins ??
      (opts.ratingKey === GROUP_RATING_KEYS.tag ? tagTeamCoins(shown === 1) : groupPlaceCoins(shown, finishers.length));
    // Awaited (a request's unawaited work can be cut off when it answers) and once per game (the ledger);
    // rewardGroup never throws, so a failed award can't stop the settle.
    if (f.played !== false && coins > 0) await rewardGroup(db, f.userId, match.id, coins);
    const delta = change.get(f.userId);
    const rated = humans.length >= 2 && delta !== undefined ? ` · ${delta >= 0 ? "+" : ""}${delta} rating` : "";
    notify(
      f.userId,
      "match_complete",
      shown === 1 ? `You won the ${opts.label}!` : `${opts.label} finished — you placed ${ordinal(shown)}`,
      `${shown === 1 ? "" : `${opts.winnerName} took 1st`}${rated}`.replace(/^ · /, "") || undefined,
      `/group/${match.id}`,
    );
  }
}
