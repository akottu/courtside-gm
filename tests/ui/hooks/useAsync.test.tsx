/**
 * Action: loading data for a screen (src/hooks/useAsync): loading, then the result or the error; a slow answer
 * for an old request never replaces a newer one; reload() asks again.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { useAsync } from "@/hooks/useAsync";
import { act, renderHook, waitFor } from "../../helpers/ui";

/** A promise the test resolves or rejects when it chooses. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test("it's loading until the load answers, then done with the answer", async (t) => {
  const answer = deferred<string>();
  const { result } = renderHook(t, () => useAsync(() => answer.promise, []));
  // Read through a function: assert.equal narrows `result.current.status`, which changes when the answer comes.
  const state = () => result.current;
  assert.equal(state().status, "loading");
  await act(async () => answer.resolve("LeBron"));
  const done = state();
  assert.deepEqual([done.status, done.status === "done" && done.data], ["done", "LeBron"]);
});

test("a load that fails is failed, with the error's message", async (t) => {
  const { result } = renderHook(t, () => useAsync(() => Promise.reject(new Error("Check your connection.")), []));
  await waitFor(() => assert.equal(result.current.status, "failed"));
  assert.equal(result.current.status === "failed" && result.current.error, "Check your connection.");
});

test("a failure that isn't an Error still gives text, not [object Object]", async (t) => {
  const { result } = renderHook(t, () => useAsync(() => Promise.reject("offline"), []));
  await waitFor(() => assert.equal(result.current.status, "failed"));
  assert.equal(result.current.status === "failed" && result.current.error, "offline");
});

test("when the id changes before the old load answers, the old answer is dropped and the new one shown", async (t) => {
  const loads = new Map([
    ["a", deferred<string>()],
    ["b", deferred<string>()],
  ]);
  const { result, rerender } = renderHook(t, ({ id }: { id: string }) => useAsync(() => loads.get(id)!.promise, [id]), {
    initialProps: { id: "a" },
  });
  rerender({ id: "b" });
  await act(async () => loads.get("b")!.resolve("answer for b"));
  await act(async () => loads.get("a")!.resolve("answer for a"));
  assert.equal(result.current.status === "done" && result.current.data, "answer for b");
});

test("while a new id loads, the old id's answer isn't shown: it's loading again", async (t) => {
  const { result, rerender } = renderHook(t, ({ id }: { id: string }) => useAsync(() => Promise.resolve(id), [id]), {
    initialProps: { id: "a" },
  });
  await waitFor(() => assert.equal(result.current.status, "done"));
  rerender({ id: "b" });
  assert.equal(result.current.status, "loading");
});

test("reload() runs the load again and shows its new answer", async (t) => {
  let calls = 0;
  const { result } = renderHook(t, () => useAsync(() => Promise.resolve(++calls), []));
  await waitFor(() => assert.equal(result.current.status, "done"));
  act(() => result.current.reload());
  await waitFor(() => assert.equal(result.current.status === "done" && result.current.data, 2));
});
