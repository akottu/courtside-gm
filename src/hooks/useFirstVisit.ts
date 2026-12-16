"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { hasStoredSession, hasVisited, markVisited } from "@/data/firstVisit";
import { FIRST_DRAFT_PATH, FIRST_VISIT_ATTRIBUTE, startsFirstDraft } from "@/domain/draft/firstDraft";

/**
 * The home page's first-visit move: a guest who has never been here goes straight into a first draft
 * (FIRST_DRAFT_PATH) instead of reading the home page. Everyone is marked visited on their first look, so it
 * happens once per browser. Shows the page again (FirstVisitGate hid it) when it stays, and when it leaves.
 */
export function useFirstVisit(): void {
  const router = useRouter();
  useEffect(() => {
    const show = () => document.documentElement.removeAttribute(FIRST_VISIT_ATTRIBUTE);
    if (hasVisited()) {
      show();
      return;
    }
    const go = startsFirstDraft({
      visited: false,
      hasSession: hasStoredSession(),
      hash: window.location.hash,
      userAgent: navigator.userAgent,
    });
    markVisited(go);
    if (!go) {
      show();
      return;
    }
    router.replace(FIRST_DRAFT_PATH);
    // The draft page is drawn once this page is gone.
    return show;
  }, [router]);
}
