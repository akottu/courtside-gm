"use client";

import { fetchIsAdmin } from "@/data/track";
import { useAsync } from "./useAsync";

/**
 * Whether the signed-in player is an admin, as the server says (`/api/account/admin`): null while it's asked, false
 * when signed out or the server can't say. For pages that show admins something extra; anything an admin can do
 * is still checked by its route (`requireAdmin`). `check` is the question to ask (the server's, unless a test
 * gives another).
 */
export function useIsAdmin(signedIn: boolean, check: () => Promise<boolean> = fetchIsAdmin): boolean | null {
  const state = useAsync(() => (signedIn ? check() : Promise.resolve(false)), [signedIn, check]);
  return state.status === "done" ? state.data : state.status === "failed" ? false : null;
}
