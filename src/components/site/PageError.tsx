"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportError } from "@/data/reportError";
import CenteredMessage from "@/components/ui/CenteredMessage";
import { btnOutline, btnPrimary } from "@/components/ui";

/**
 * What an error.tsx shows when a page crashes: says so plainly, reports it,
 * and offers a retry and a way home. `where` labels the report.
 */
export default function PageError({
  error,
  reset,
  where,
  title = "Something broke on this page",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  where: string;
  title?: string;
}) {
  useEffect(() => {
    reportError(error, `${where}${error.digest ? ` ${error.digest}` : ""}`);
  }, [error, where]);
  return (
    <CenteredMessage
      eyebrow="Technical foul"
      title={title}
      action={
        <div className="flex gap-2">
          <button onClick={reset} className={btnPrimary}>
            Try again
          </button>
          <Link href="/" className={btnOutline}>
            Home
          </Link>
        </div>
      }
    >
      It&apos;s been reported. Your saved games and coins are safe. Try again, or head back home.
    </CenteredMessage>
  );
}
