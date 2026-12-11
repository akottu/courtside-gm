"use client";

import { useId, useState, type ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";

/**
 * A small "i" in a home card's top-right corner: how the event works, its
 * rules and what it pays, in a box.
 */
export default function EventInfo({
  title,
  color,
  children,
}: {
  title: string;
  /** The card's color (its label's), for the icon and the box's heading. */
  color: string;
  /** The rules, as a list of <li>. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`How ${title} works`}
        title={`How ${title} works`}
        className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-lg text-neutral-500 transition hover:bg-white/5 hover:text-neutral-200"
      >
        <Icon name="info" />
      </button>
      {open && (
        <Modal labelledBy={id} onClose={() => setOpen(false)} className="max-w-md">
          <div className="flex max-h-[80vh] flex-col gap-3 overflow-y-auto rounded-2xl border border-neutral-800 bg-neutral-950 p-5 text-left shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 id={id} className="text-lg font-extrabold" style={{ color }}>
                How {title} works
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 hover:bg-white/5 hover:text-white"
              >
                <Icon name="close" />
              </button>
            </div>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-neutral-300 marker:text-neutral-600">
              {children}
            </ul>
          </div>
        </Modal>
      )}
    </>
  );
}

/** "1st 500 · 2nd 250 · 3rd 100 · 4th 50 · 5th 25 coins". */
export function prizeLine(prizes: readonly number[]): string {
  const place = ["1st", "2nd", "3rd", "4th", "5th", "6th"];
  return `${prizes.map((c, i) => `${place[i]} ${c.toLocaleString("en-US")}`).join(" · ")} coins`;
}
