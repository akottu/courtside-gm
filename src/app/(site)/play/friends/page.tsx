import { redirect } from "next/navigation";
import { FRIEND_HREF } from "@/domain/modes/catalog";

/**
 * The old Custom Game screen's address: games with friends are set up on New
 * game's "A friend" now, so old links (and their ?mode=, ?category= and
 * ?challenge=) go there.
 */
export default function OldCustomGamePage({ searchParams }: { searchParams: Record<string, string | string[]> }) {
  const next = new URLSearchParams(FRIEND_HREF.split("?")[1]);
  const one = (k: string) => {
    const v = searchParams[k];
    return typeof v === "string" ? v : undefined;
  };
  // The Cut was "gauntlet" here; New game calls it "group-gauntlet".
  const mode = one("mode");
  if (mode) next.set("mode", mode === "gauntlet" ? "group-gauntlet" : mode);
  for (const k of ["category", "challenge"]) {
    const v = one(k);
    if (v) next.set(k, v);
  }
  redirect(`${FRIEND_HREF.split("?")[0]}?${next.toString()}`);
}
