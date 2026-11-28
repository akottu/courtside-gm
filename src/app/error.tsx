"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportError } from "@/data/reportError";

/** When a page crashes: say so plainly, report it, and offer a way back. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error, `page${error.digest ? ` ${error.digest}` : ""}`), [error]);
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">Technical foul</p>
      <h1 className="text-2xl font-extrabold text-white">Something broke on this page</h1>
      <p className="text-sm text-neutral-400">
        It&apos;s been reported. Your saved games and coins are safe. Try again, or head back home.
      </p>
      <div className="flex gap-2">
        <button
          onClick={reset}
          className="min-h-11 rounded-xl bg-amber-500 px-5 text-sm font-extrabold text-neutral-950 hover:bg-amber-400"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-xl border border-neutral-700 px-5 text-sm font-semibold text-neutral-200"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
