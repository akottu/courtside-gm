import Eyebrow from "@/components/kit/Eyebrow";
import type { RecapSource } from "@/domain/recap/recapShared";

/**
 * Marks a recap as AI-written. Deliberately quiet — the template recap gets
 * no badge at all, so the absence of one is the normal case.
 */
export default function RecapBadge({ source }: { source: RecapSource | null | undefined }) {
  if (source !== "ai") return null;

  return (
    <Eyebrow
      as="span"
      size="xs"
      className="inline-flex items-center gap-1 rounded-full border border-neutral-700/80 px-1.5 py-0.5 text-neutral-500"
    >
      <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 0l2.4 7.2L21.6 9.6 14.4 12 12 19.2 9.6 12 2.4 9.6 9.6 7.2 12 0z" />
      </svg>
      AI Recap
    </Eyebrow>
  );
}
