"use client";

import { useEffect, useRef } from "react";

/**
 * On phones the draft stacks into one column, so after you bid, the result
 * (who bid what, who won) can end up scrolled off above you. Whenever `key`
 * changes, this brings the element back to the top of the screen, but only
 * on narrow screens and only if its top is hidden.
 */
export function useScrollIntoView<T extends HTMLElement>(key: string | number | null) {
  const ref = useRef<T>(null);
  const first = useRef(true);
  useEffect(() => {
    if (key === null) return;
    // Not on first render: opening the page shouldn't jump.
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el || typeof window === "undefined" || window.innerWidth >= 768) return;
    const header = 72; // the sticky header
    if (el.getBoundingClientRect().top >= header) return;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - header, behavior: "smooth" });
  }, [key]);
  return ref;
}
