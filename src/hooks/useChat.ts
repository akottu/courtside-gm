"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/data/supabase";

export interface ChatMessage {
  id: string;
  user_id: string;
  display_name: string;
  body: string;
  created_at: string;
}

interface UseChatOptions {
  matchId?: string | null;
  groupId?: string | null;
  userId: string | null;
  displayName: string | null;
}

// Basic profanity filter for public lobbies
const PROFANITY_LIST = new Set([
  "fuck",
  "shit",
  "ass",
  "bitch",
  "damn",
  "dick",
  "pussy",
  "cock",
  "cunt",
  "bastard",
  "asshole",
  "motherfucker",
  "fucker",
  "bullshit",
  "nigger",
  "nigga",
  "fag",
  "faggot",
  "retard",
  "retarded",
]);

export function filterProfanity(text: string): string {
  return text.replace(/\b\w+\b/g, (word) => {
    if (PROFANITY_LIST.has(word.toLowerCase())) {
      return word[0] + "*".repeat(word.length - 1);
    }
    return word;
  });
}

export function useChat({ matchId, groupId, userId, displayName }: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>["channel"]> | null>(null);

  const roomId = matchId || groupId;
  const roomType = matchId ? "match" : "group";

  // Load existing messages and subscribe to new ones
  useEffect(() => {
    if (!supabase || !roomId) return;
    const client = supabase;

    // Fetch existing messages (silently skip if table doesn't exist)
    const col = roomType === "match" ? "match_id" : "group_id";
    void client
      .from("chat_messages")
      .select("id, user_id, display_name, body, created_at")
      .eq(col, roomId)
      .order("created_at", { ascending: true })
      .limit(200)
      .then(({ data, error: fetchErr }) => {
        if (!fetchErr && data) setMessages(data as ChatMessage[]);
      });

    // Subscribe to new messages. Use a unique channel name to avoid
    // collisions with other realtime subscriptions on the same entity.
    let channel: ReturnType<typeof client.channel> | null = null;
    try {
      channel = client
        .channel(`chat-${roomType}-${roomId}-${Date.now()}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "chat_messages",
            filter: `${col}=eq.${roomId}`,
          },
          (payload) => {
            const msg = payload.new as ChatMessage;
            setMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev;
              // Replace the optimistic temp message from the same user with same body
              const withoutTemp = prev.filter(
                (m) => !(m.id.startsWith("temp-") && m.user_id === msg.user_id && m.body === msg.body),
              );
              return [...withoutTemp, msg];
            });
          },
        )
        .subscribe();
      channelRef.current = channel;
    } catch {
      // chat_messages table may not exist yet — page still works without chat
    }

    return () => {
      if (channel) void client.removeChannel(channel);
      channelRef.current = null;
    };
  }, [roomId, roomType]);

  const sendMessage = useCallback(
    async (body: string) => {
      if (!supabase || !roomId || !userId || !displayName || !body.trim()) return;
      const trimmed = body.trim().slice(0, 500);
      setSending(true);

      const col = roomType === "match" ? "match_id" : "group_id";
      const row = {
        [col]: roomId,
        user_id: userId,
        display_name: displayName,
        body: trimmed,
      };

      // Optimistic insert
      const optimistic: ChatMessage = {
        id: `temp-${Date.now()}`,
        user_id: userId,
        display_name: displayName,
        body: trimmed,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimistic]);

      const { error } = await supabase.from("chat_messages").insert(row);
      if (error) {
        // Remove optimistic message on failure
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      }
      setSending(false);
    },
    [roomId, roomType, userId, displayName],
  );

  return { messages, sendMessage, sending };
}
