import { SESSION_KEY, TUTORIAL_SEEN_KEY, VISITED_KEY } from "@/domain/draft/firstDraft";

/**
 * Browser storage for a guest's first visit (src/domain/draft/firstDraft): whether this browser has been here,
 * whether it holds a sign-in, and marking the draft's how-to-play popup seen. When storage is blocked (private
 * browsing), the browser counts as visited and signed out, so nobody is sent into a first draft on every visit.
 */

/** Whether this browser has been to the site before. */
export function hasVisited(): boolean {
  try {
    return localStorage.getItem(VISITED_KEY) !== null;
  } catch {
    return true;
  }
}

/** Marks this browser as having been here; `firstDraft`: and the draft's how-to-play as seen (the first draft teaches it). */
export function markVisited(firstDraft: boolean): void {
  try {
    localStorage.setItem(VISITED_KEY, "1");
    if (firstDraft) localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
  } catch {
    // Storage blocked: hasVisited() already says visited, so nothing repeats.
  }
}

/** Whether this browser holds a Supabase sign-in (read without waiting for the auth client to load). */
export function hasStoredSession(): boolean {
  try {
    return Object.keys(localStorage).some((k) => SESSION_KEY.test(k));
  } catch {
    return false;
  }
}
