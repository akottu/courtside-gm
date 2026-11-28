"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/data/supabase";

// Dynamically import the real profile page to avoid duplication
import PublicProfilePage from "@/app/profile/[id]/page";

/**
 * /u/[username] → resolves username to user ID, then renders the profile inline.
 * The URL stays as /u/akottu — no redirect to the UUID.
 */
export default function UsernamePage({ params }: { params: { username: string } }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setError(true);
      return;
    }

    void (async () => {
      const { data } = await supabase.rpc("get_profile_by_username", { uname: params.username });
      if (data?.id) {
        setUserId(data.id);
      } else {
        setError(true);
      }
    })();
  }, [params.username]);

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
        <h1 className="text-2xl font-extrabold text-white">User not found</h1>
        <p className="text-sm text-neutral-500">No player with the username &ldquo;{params.username}&rdquo; exists.</p>
        <a href="/" className="text-sm font-semibold text-amber-400 hover:text-amber-300">
          Back to Courtside GM
        </a>
      </main>
    );
  }

  if (!userId) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-neutral-500">Loading profile&hellip;</p>
      </main>
    );
  }

  // Render the actual profile page with the resolved user ID
  return <PublicProfilePage params={{ id: userId }} />;
}
