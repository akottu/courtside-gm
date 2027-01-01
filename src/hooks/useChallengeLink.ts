"use client";

import { useCallback, useState } from "react";
import { createChallenge } from "@/data/lineupChallenges";
import { guestName, rememberMade } from "@/data/challengeStorage";
import { trackShare } from "@/data/track";
import type { ChallengeDraftInput } from "@/domain/pvp/lineupChallenge";
import { useCopyToClipboard } from "./useCopyToClipboard";

export type ChallengeLinkState = "idle" | "creating" | "copied" | "shared" | "failed";

/**
 * Sends a finished draft as a challenge: the first tap makes it (/api/challenges, signed in or as a guest), then
 * every tap hands the link to the phone's share sheet when there is one, else copies it. `url` is the link once made;
 * `copyFailed` holds it when the clipboard refused, for the page to show to copy by hand.
 */
export function useChallengeLink(draft: ChallengeDraftInput | null, text: string) {
  const [state, setState] = useState<ChallengeLinkState>("idle");
  const [url, setUrl] = useState<string | null>(null);
  const clipboard = useCopyToClipboard();

  const send = useCallback(async () => {
    if (!draft) return;
    let link = url;
    if (!link) {
      setState("creating");
      const made = await createChallenge(draft, guestName());
      if (!made.ok) {
        setState("failed");
        return;
      }
      rememberMade(made.id);
      link = `${window.location.origin}/challenge/${made.id}`;
      setUrl(link);
    }
    if (navigator.share) {
      try {
        await navigator.share({ text, url: link });
        trackShare("challenge");
        setState("shared");
        return;
      } catch {
        // The sheet was closed: copy the link instead, so it's ready to paste.
      }
    }
    if (await clipboard.copy(`${text} ${link}`)) {
      trackShare("challenge");
      setState("copied");
    } else setState("failed");
  }, [draft, url, text, clipboard]);

  return { state, url, copyFailed: clipboard.failed, send };
}
