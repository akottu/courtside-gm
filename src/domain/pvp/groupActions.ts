/**
 * The group actions (`/api/group`) that the browser and the server type alike: joining, the lobby, the CPU seats,
 * the moves in a draft and in The Cut. The browser's full list adds its typed create, lobby, list and move
 * (src/hooks/groupClient GroupActionBody); the server's reads those as whatever arrived and checks each value
 * (src/server/groupOps GroupBody). One list, so the two can't drift.
 */
import type { CpuTier } from "@/domain/cpu/cpu";

export type SharedGroupAction =
  | { op: "join"; id: string; team?: number }
  | { op: "invite"; id: string; userIds: string[] }
  | { op: "decline_invite"; id: string }
  | { op: "leave"; id: string }
  | { op: "start"; id: string }
  | { op: "cancel"; id: string }
  | { op: "kick"; id: string; userId: string }
  | { op: "add_cpu"; id: string; difficulty?: CpuTier; team?: number }
  | { op: "team"; id: string; team: number; userId?: string }
  | { op: "tag_vs_cpus"; category?: string | null; difficulty?: CpuTier }
  | { op: "cut_vs_cpus"; category?: string | null }
  | { op: "sealed_vs_cpus"; category?: string | null; mode?: "sealed-list" | "read-the-room" }
  | { op: "set_cpu_difficulty"; id: string; userId: string; difficulty: CpuTier }
  | { op: "force"; id: string }
  | { op: "bid"; id: string; passed: boolean; amount?: number }
  | { op: "timeout"; id: string }
  | { op: "place"; id: string; slot: number }
  | { op: "gauntlet_play"; id: string }
  | { op: "gauntlet_close"; id: string }
  | { op: "gauntlet_round"; id: string; userId: string; round: number };
