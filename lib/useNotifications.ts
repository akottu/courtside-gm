"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  created_at: string;
}

async function getToken() {
  const { getAccessToken } = await import("@/lib/getAccessToken");
  return getAccessToken();
}

async function notifAction(body: Record<string, unknown>) {
  const token = await getToken();
  if (!token) return null;
  const res = await fetch("/api/notifications", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return res.ok ? res.json() : null;
}

/**
 * Hook for the notification bell. Polls every 30s, plus Realtime push.
 */
export function useNotifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) return;
    const data = await notifAction({ op: "list", limit: 20 });
    if (data) {
      setNotifications(data.notifications as Notification[]);
      setUnread(data.unread as number);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnread(0);
      setLoading(false);
      return;
    }
    void refresh();
    const poll = setInterval(() => void refresh(), 30_000);

    // Realtime: listen for new notifications
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let channel: any = null;
    if (supabase) {
      try {
        channel = supabase
          .channel(`notif-${user.id}-${Date.now()}`)
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "in_app_notifications", filter: `user_id=eq.${user.id}` },
            () => void refresh(),
          )
          .subscribe();
      } catch {
        // Realtime not available — polling handles it
      }
    }

    return () => {
      clearInterval(poll);
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [user, refresh]);

  const markRead = useCallback(async (id?: string) => {
    if (id) {
      await notifAction({ op: "mark_read", id });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      setUnread((prev) => Math.max(0, prev - 1));
    } else {
      await notifAction({ op: "mark_read", all: true });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnread(0);
    }
  }, []);

  const sendNotification = useCallback(
    async (targetId: string, type: string, title: string, body?: string, link?: string) => {
      await notifAction({ op: "send", targetId, type, title, body, link });
    },
    [],
  );

  return { notifications, unread, loading, refresh, markRead, sendNotification };
}
