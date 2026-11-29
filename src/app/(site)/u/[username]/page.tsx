"use client";

import Link from "next/link";
import CenteredMessage from "@/components/ui/CenteredMessage";
import ProfileView from "@/components/profile/ProfileView";
import { useProfileIdByUsername } from "@/hooks/usePublicProfile";

/**
 * /u/<username>: finds the player and shows their profile. The URL stays
 * /u/<username>; there's no redirect to the id.
 */
export default function UsernamePage({ params }: { params: { username: string } }) {
  const found = useProfileIdByUsername(params.username);
  if (found.status === "loading") return <CenteredMessage busy>Loading profile…</CenteredMessage>;
  if (found.status === "failed" || !found.data) {
    return (
      <CenteredMessage
        title="User not found"
        action={
          <Link href="/" className="text-sm font-semibold text-amber-400 hover:text-amber-300">
            Back to Courtside GM
          </Link>
        }
      >
        No player with the username &ldquo;{params.username}&rdquo; exists.
      </CenteredMessage>
    );
  }
  return <ProfileView userId={found.data} />;
}
