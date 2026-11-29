"use client";

import PageError from "@/components/site/PageError";

/** A crash on this page keeps the rest of the site (and the header) working. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PageError error={error} reset={reset} where="group" title="This group draft hit a snag" />;
}
