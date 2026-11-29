"use client";

import PageError from "@/components/site/PageError";

/** When a page crashes: say so plainly, report it, and offer a way back. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PageError error={error} reset={reset} where="page" />;
}
