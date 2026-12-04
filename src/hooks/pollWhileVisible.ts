"use client";

/**
 * Runs `refresh` every `ms` while the page is on screen, and not at all while
 * its tab is in the background (a tab left open overnight would otherwise
 * keep downloading). Coming back to the tab refreshes at once, then the
 * timer starts again. Returns the cleanup for a useEffect.
 */
export function pollWhileVisible(refresh: () => void, ms: number): () => void {
  if (typeof document === "undefined") return () => undefined;
  let timer: ReturnType<typeof setInterval> | null = null;
  const start = () => {
    if (timer === null) timer = setInterval(refresh, ms);
  };
  const stop = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  const onChange = () => {
    if (document.visibilityState === "visible") {
      refresh();
      start();
    } else stop();
  };
  if (document.visibilityState === "visible") start();
  document.addEventListener("visibilitychange", onChange);
  return () => {
    stop();
    document.removeEventListener("visibilitychange", onChange);
  };
}
