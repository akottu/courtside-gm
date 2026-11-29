"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const COPIED_MS = 2500;

/**
 * Copies text to the clipboard. `copied` is true for a moment after it
 * works; `failed` holds the text when the browser blocked it, so the page
 * can show it for the player to copy by hand (<CopyFallback>).
 */
export function useCopyToClipboard() {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = useCallback(async (text: string): Promise<boolean> => {
    try {
      if (!navigator.clipboard) throw new Error("No clipboard");
      await navigator.clipboard.writeText(text);
      setFailed(null);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
      return true;
    } catch {
      setFailed(text);
      return false;
    }
  }, []);

  return { copied, failed, copy };
}
