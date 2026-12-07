/**
 * Whether this page was opened by a Play button that means "start now"
 * (`?go=1`, from New game), and removes the flag from the address so a reload
 * or Back lands on the page itself rather than starting again. Browser only:
 * call it after mount.
 */
export function takeGoParam(): boolean {
  if (typeof window === "undefined") return false;
  const url = new URL(window.location.href);
  if (url.searchParams.get("go") !== "1") return false;
  url.searchParams.delete("go");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  return true;
}

/** `href` with the start-now flag added (takeGoParam reads it). */
export const withGo = (href: string): string => `${href}${href.includes("?") ? "&" : "?"}go=1`;
