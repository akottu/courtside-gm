import type { ModeStatus } from "@/domain/progression/modeUnlocks";
import { getAccessToken, postAsUser } from "./getAccessToken";

/** The signed-in player's modes: which are open and how close the rest are. Null when signed out. */
export async function fetchModeStatuses(): Promise<ModeStatus[] | null> {
  const token = await getAccessToken();
  if (!token) return null;
  const res = await fetch("/api/modes", { headers: { authorization: `Bearer ${token}` } });
  const body = (await res.json().catch(() => null)) as { modes?: ModeStatus[]; error?: string } | null;
  if (!res.ok || !body?.modes) throw new Error(body?.error ?? "Couldn't load your modes.");
  return body.modes;
}

/** Buy a locked mode with coins (the server checks the price and that it's locked). */
export function buyMode(id: string) {
  return postAsUser("/api/purchase", { kind: "mode", id });
}
