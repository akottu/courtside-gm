import ProfileView from "@/components/profile/ProfileView";

export default function PublicProfilePage({ params }: { params: { id: string } }) {
  return <ProfileView userId={params.id} />;
}
