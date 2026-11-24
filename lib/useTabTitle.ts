"use client";

import { useEffect } from "react";

/**
 * Sets the browser tab's title while a page is open, for pages whose shared
 * title is written for link previews ("akottu challenged you…") rather than
 * for the people playing. Null leaves the page's own title alone.
 */
export function useTabTitle(title: string | null) {
  useEffect(() => {
    if (!title) return;
    const full = `${title} | Courtside GM`;
    document.title = full;
    // Next can restore the metadata title after a client render; put ours back.
    const t = setTimeout(() => {
      if (document.title !== full) document.title = full;
    }, 300);
    return () => clearTimeout(t);
  }, [title]);
}
