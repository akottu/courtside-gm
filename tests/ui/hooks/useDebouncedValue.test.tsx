/**
 * Action: waiting for typing to pause (src/hooks/useDebouncedValue): the value settles once it has stopped
 * changing for the wait, so a search runs once per pause rather than once per key.
 */
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { act, renderHook } from "../../helpers/ui";

test("a new value settles once it has been still for the wait, not before", (t) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  t.after(() => mock.timers.reset());
  const { result, rerender } = renderHook(t, ({ q }: { q: string }) => useDebouncedValue(q, 250), {
    initialProps: { q: "" },
  });
  rerender({ q: "LeB" });
  act(() => mock.timers.tick(249));
  assert.equal(result.current, "");
  act(() => mock.timers.tick(1));
  assert.equal(result.current, "LeB");
});

test("typing again before the wait is over starts the wait again, and only the last value settles", (t) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  t.after(() => mock.timers.reset());
  const { result, rerender } = renderHook(t, ({ q }: { q: string }) => useDebouncedValue(q, 250), {
    initialProps: { q: "" },
  });
  rerender({ q: "Le" });
  act(() => mock.timers.tick(200));
  rerender({ q: "LeBron" });
  act(() => mock.timers.tick(200));
  assert.equal(result.current, "");
  act(() => mock.timers.tick(50));
  assert.equal(result.current, "LeBron");
});

test("with no wait given, it waits 250 ms", (t) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  t.after(() => mock.timers.reset());
  const { result, rerender } = renderHook(t, ({ q }: { q: string }) => useDebouncedValue(q), {
    initialProps: { q: "" },
  });
  rerender({ q: "x" });
  act(() => mock.timers.tick(249));
  assert.equal(result.current, "");
  act(() => mock.timers.tick(1));
  assert.equal(result.current, "x");
});
