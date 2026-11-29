"use client";

import ModeRatings from "@/components/progression/ModeRatings";
import { card, SectionLabel } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useModeRatings } from "@/hooks/useModeRatings";

/** The signed-in player's rating in each mode, as a compact card (nothing when signed out). */
export default function MyRatingsCard() {
  const { user } = useAuth();
  const ratings = useModeRatings(user?.id ?? null);
  if (!user) return null;
  return (
    <aside aria-labelledby="mine-h" className={`${card} p-4 sm:p-[18px]`}>
      <SectionLabel id="mine-h">Your ratings</SectionLabel>
      <div className="mt-2">
        {ratings ? (
          <ModeRatings ratings={ratings} variant="list" />
        ) : (
          <div className="h-20 animate-pulse rounded-lg bg-neutral-900" />
        )}
      </div>
    </aside>
  );
}
