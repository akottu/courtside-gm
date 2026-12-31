"use client";

import { useEffect, useRef } from "react";

/**
 * A modal dialog on the browser's own <dialog>: it keeps focus inside, closes
 * on Escape or a click outside the box, makes the page behind inert, and
 * sits above everything (the top layer), so it needs no z-index.
 * `labelledBy` is the id of the dialog's heading. `focusFirst={false}` opens it with
 * the box itself focused, not its first button, so nothing shows as selected.
 */
export default function Modal({
  labelledBy,
  onClose,
  children,
  className = "",
  focusFirst = true,
}: {
  labelledBy: string;
  focusFirst?: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      if (!focusFirst) dialog.focus();
    }
    return () => dialog?.close();
  }, [focusFirst]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      tabIndex={focusFirst ? undefined : -1}
      onCancel={(e) => {
        e.preventDefault(); // Escape: let the owner decide (it unmounts us)
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // the backdrop, outside the box
      }}
      className={`m-auto w-[calc(100%-2rem)] outline-none max-w-sm bg-transparent p-0 text-inherit backdrop:bg-black/75 backdrop:backdrop-blur-sm ${className}`}
    >
      {children}
    </dialog>
  );
}
