"use client";

import { Fragment } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Starts the game below over whenever the page's search params change.
 * "Run it back" pushes a new URL (rerunUrl adds a fresh `t`), and the mode
 * pages set up their draft once on mount, so a new URL must mean a new mount.
 * Use inside the page's <Suspense> (useSearchParams needs one).
 */
export default function NewGamePerUrl({ children }: { children: React.ReactNode }) {
  const params = useSearchParams();
  return <Fragment key={params.toString()}>{children}</Fragment>;
}
