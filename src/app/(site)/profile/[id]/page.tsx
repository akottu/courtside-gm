import type { Metadata } from "next";
import { privatePage } from "@/app/_shared/seo";
import ProfileView from "@/components/profile/ProfileView";

export const metadata: Metadata = privatePage(
  "GM profile",
  "A Courtside GM player's record, ratings and recent games.",
);

export default function PublicProfilePage({ params }: { params: { id: string } }) {
  return <ProfileView userId={params.id} />;
}
