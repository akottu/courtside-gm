"use client";

import { useState } from "react";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import { TRAILERS } from "@/content/trailers";
import type { RuleStep } from "@/domain/modes/groupRules";
import { modeTrailer, shortLink, trailerLink } from "@/domain/site/trailers";

const watch =
  "flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line text-sm font-bold text-ink-body transition hover:border-line-bold hover:text-ink";

/** How a mode plays, step by step, in a dialog (the Rules button, a mode tile's ⓘ), with its trailer and Short on
 *  YouTube once they're up. */
export default function ModeRulesModal({
  name,
  tagline,
  steps,
  onClose,
}: {
  name: string;
  /** A line above the steps (the mode's one-line summary), when there is one. */
  tagline?: string;
  steps: RuleStep[];
  onClose: () => void;
}) {
  // Opened by a tap, so the browser's clock: a trailer posted since the page loaded shows.
  const [now] = useState(() => new Date());
  const trailer = modeTrailer(TRAILERS, name, now);
  const short = trailer ? shortLink(trailer, now) : null;
  return (
    <Modal labelledBy="mode-rules-h" onClose={onClose}>
      <div className="flex max-h-[85vh] flex-col gap-4 overflow-y-auto rounded-2xl border border-line bg-panel-deep p-5">
        <div>
          <h2 id="mode-rules-h" className="text-lg font-extrabold text-ink">
            How {name} plays
          </h2>
          {tagline && <p className="mt-0.5 text-xs text-ink-muted">{tagline}</p>}
        </div>
        <ol className="flex flex-col gap-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-panel-raised text-xs font-black text-ink">
                {i + 1}
              </span>
              <div>
                <p className="text-sm font-bold text-ink">{s.title}</p>
                <p className="text-sm text-ink-muted">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        {trailer && (
          <div className="flex gap-2">
            <a href={trailerLink(trailer)} target="_blank" rel="noopener noreferrer" className={watch}>
              <Icon name="smart_display" className="text-brand-400" /> Watch the trailer
            </a>
            {short && (
              <a href={short} target="_blank" rel="noopener noreferrer" className={watch}>
                <Icon name="smart_display" className="text-brand-400" /> Watch the Short
              </a>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-xl border border-line-strong text-sm font-bold text-ink-soft hover:bg-white/5"
        >
          Got it
        </button>
      </div>
    </Modal>
  );
}
