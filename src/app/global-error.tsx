"use client";

import { useEffect } from "react";
import { reportError } from "@/data/reportError";

/** The last resort, when even the layout fails: a bare page with a way back. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error, "layout"), [error]);
  return (
    <html lang="en">
      <body style={{ background: "#0a0a0a", color: "#e5e5e5", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 420, margin: "20vh auto", padding: 16, textAlign: "center" }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: "#fff" }}>Something broke</h1>
          <p style={{ color: "#a3a3a3" }}>It&apos;s been reported. Your saved games and coins are safe.</p>
          <button
            onClick={reset}
            style={{
              marginTop: 12,
              minHeight: 44,
              padding: "0 20px",
              borderRadius: 12,
              border: 0,
              background: "#f59e0b",
              fontWeight: 800,
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
