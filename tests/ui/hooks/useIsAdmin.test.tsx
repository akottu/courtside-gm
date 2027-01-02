/**
 * Action: asking whether the signed-in player is an admin (src/hooks/useIsAdmin), for pages that show admins
 * something extra: unknown while asked, then the server's answer; signed out is never an admin.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { renderHook, waitFor } from "../../helpers/ui";

/** The server's answer, recording how often it was asked. */
function server(answer: boolean | Error) {
  const asked = { count: 0 };
  const check = () => {
    asked.count++;
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  };
  return { check, asked };
}

test("signed in as an admin: unknown while asking, then true", async (t) => {
  const { check } = server(true);
  const { result } = renderHook(t, () => useIsAdmin(true, check));
  const first = result.current;
  await waitFor(() => assert.equal(result.current, true));
  assert.equal(first, null);
});

test("signed in as a player: false", async (t) => {
  const { check } = server(false);
  const { result } = renderHook(t, () => useIsAdmin(true, check));
  await waitFor(() => assert.equal(result.current, false));
});

test("signed out: false, and the server isn't asked", async (t) => {
  const { check, asked } = server(true);
  const { result } = renderHook(t, () => useIsAdmin(false, check));
  await waitFor(() => assert.equal(result.current, false));
  assert.equal(asked.count, 0);
});

test("when the server can't answer, not an admin", async (t) => {
  const { check } = server(new Error("offline"));
  const { result } = renderHook(t, () => useIsAdmin(true, check));
  await waitFor(() => assert.equal(result.current, false));
});
