"use client";

/**
 * Sends a crash in someone's browser to /api/client-error, which writes it to
 * the server logs (Vercel → Logs, search "[client error]"). At most a few per
 * page load, and the same message once.
 */
const sent = new Set<string>();

export function reportError(error: unknown, where: string): void {
  if (typeof window === "undefined" || sent.size >= 5) return;
  const e = error instanceof Error ? error : new Error(String(error));
  const message = e.message.slice(0, 300);
  if (!message || sent.has(message)) return;
  // Noise from extensions and cancelled loads.
  if (/ResizeObserver loop|Script error\.?$|chrome-extension:|Load failed|NetworkError|Failed to fetch/i.test(message))
    return;
  sent.add(message);
  const body = JSON.stringify({
    message,
    stack: (e.stack ?? "").slice(0, 1500),
    where,
    path: window.location.pathname,
    ua: navigator.userAgent.slice(0, 200),
  });
  try {
    if (navigator.sendBeacon) navigator.sendBeacon("/api/client-error", new Blob([body], { type: "application/json" }));
    else void fetch("/api/client-error", { method: "POST", body, keepalive: true });
  } catch {
    /* nowhere to report to */
  }
}
