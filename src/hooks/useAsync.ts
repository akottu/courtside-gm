"use client";

import { useCallback, useEffect, useMemo, useState, type DependencyList } from "react";

export type AsyncState<T> = { status: "loading" } | { status: "done"; data: T } | { status: "failed"; error: string };

/**
 * Runs `load` when `deps` change (or `reload()` is called) and returns its
 * result. A result that arrives after the deps have changed again (or after
 * unmount) is dropped, so a slow answer for the old id never replaces the new one.
 *
 * ESLint checks `deps` against `load` (react-hooks additionalHooks).
 */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    load().then(
      (data) => {
        if (current) setState({ status: "done", data });
      },
      (err: unknown) => {
        if (current) setState({ status: "failed", error: err instanceof Error ? err.message : String(err) });
      },
    );
    return () => {
      current = false;
    };
    // The caller's deps stand in for `load`, which is a new function every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return useMemo(() => ({ ...state, reload }), [state, reload]);
}
