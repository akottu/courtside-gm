"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False on the server and while the browser takes over the server's HTML, then
 * true. Text that depends on the clock ("2d 4h left") waits for it: a cached page
 * built in an earlier hour would otherwise disagree with the browser's first
 * render, and React throws the page away and renders it again (errors #418/#425).
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
