"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

/** Fire-and-forget: send an in-app notification via the API */
async function sendNotif(targetId: string, type: string, title: string, body?: string, link?: string) {
  const { getAccessToken } = await import("@/lib/getAccessToken");
  const token = await getAccessToken();
  if (!token) return;
  void fetch("/api/notifications", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ op: "send", targetId, type, title, body, link }),
  }).catch(() => {});
}

export interface FriendRow {
  friendship_id: string;
  status: "pending" | "accepted" | "declined";
  requester_id: string;
  addressee_id: string;
  friend_id: string;
  display_name: string;
  avatar_url: string | null;
  gm_title: string | null;
  created_at: string;
}

/**
 * Hook to manage the current user's friends list.
 * Returns friends (accepted), incoming requests (pending where I'm addressee),
 * outgoing requests (pending where I'm requester), and action functions.
 */
export function useFriends() {
  const { user } = useAuth();
  const [all, setAll] = useState<FriendRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    const { data } = await supabase.rpc("get_friends");
    setAll((data as FriendRow[] | null) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  // Memoized: a new array every render made effects that depend on these
  // (FriendsLeaderboard) refetch in an endless loop.
  const friends = useMemo(() => all.filter((f) => f.status === "accepted"), [all]);
  const incoming = useMemo(
    () => all.filter((f) => f.status === "pending" && f.addressee_id === user?.id),
    [all, user?.id],
  );
  const outgoing = useMemo(
    () => all.filter((f) => f.status === "pending" && f.requester_id === user?.id),
    [all, user?.id],
  );

  const sendRequest = useCallback(
    async (targetId: string) => {
      if (!supabase) return null;
      const { data } = await supabase.rpc("send_friend_request", { target_id: targetId });
      // Notify the target about the friend request
      const myName = user?.user_metadata?.display_name ?? user?.user_metadata?.full_name ?? "Someone";
      void sendNotif(targetId, "friend_request", `${myName} sent you a friend request`, undefined, "/profile");
      await load();
      return data as { status: string; id?: string; error?: string } | null;
    },
    [load, user],
  );

  const acceptRequest = useCallback(
    async (friendshipId: string) => {
      if (!supabase) return;
      // Find who sent the request so we can notify them
      const req = all.find((f) => f.friendship_id === friendshipId);
      await supabase.rpc("accept_friend_request", { friendship_id: friendshipId });
      if (req) {
        const myName = user?.user_metadata?.display_name ?? user?.user_metadata?.full_name ?? "Someone";
        void sendNotif(
          req.friend_id,
          "friend_request",
          `${myName} accepted your friend request`,
          undefined,
          "/profile",
        );
      }
      await load();
    },
    [load, all, user],
  );

  const declineRequest = useCallback(
    async (friendshipId: string) => {
      if (!supabase) return;
      await supabase.rpc("decline_friend_request", { friendship_id: friendshipId });
      await load();
    },
    [load],
  );

  const removeFriend = useCallback(
    async (friendshipId: string) => {
      if (!supabase) return;
      await supabase.rpc("remove_friend", { friendship_id: friendshipId });
      await load();
    },
    [load],
  );

  /** Get the friendship status with a specific user */
  const statusWith = useCallback(
    (
      targetId: string,
    ): { status: "none" | "pending_incoming" | "pending_outgoing" | "accepted"; friendshipId?: string } => {
      const f = all.find((r) => r.friend_id === targetId);
      if (!f) return { status: "none" };
      if (f.status === "accepted") return { status: "accepted", friendshipId: f.friendship_id };
      if (f.requester_id === user?.id) return { status: "pending_outgoing", friendshipId: f.friendship_id };
      return { status: "pending_incoming", friendshipId: f.friendship_id };
    },
    [all, user?.id],
  );

  return {
    friends,
    incoming,
    outgoing,
    all,
    loading,
    sendRequest,
    acceptRequest,
    declineRequest,
    removeFriend,
    statusWith,
    refresh: load,
  };
}
