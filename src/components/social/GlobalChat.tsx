"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import { useEffect, useRef, useState, useCallback } from "react";
import { useAuth } from "@/hooks/AuthContext";
import { supabase } from "@/data/supabase";
import Avatar from "@/components/ui/Avatar";

interface ChatMessage {
  id: number;
  user_id: string;
  user_name: string;
  message: string;
  created_at: string;
}

const MAX_MSG_LENGTH = 500;
const PAGE_SIZE = 50;

/**
 * Global chat as a floating bubble in the bottom-right corner.
 * Matches the ChatPanel pattern used in matches.
 */
export default function GlobalChat() {
  const { user, displayName, signInWithGoogle } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevCount = useRef(0);
  const lastReadRef = useRef<string | null>(null);
  // Latest messages for effects that should run only when `open` changes.
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;

  // Load last-read timestamp from localStorage
  useEffect(() => {
    try {
      lastReadRef.current = localStorage.getItem("cgm-chat-last-read");
    } catch {
      /* noop */
    }
  }, []);

  // Load initial messages
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("global_chat")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE);
      if (!cancelled && data) {
        const sorted = data.reverse();
        setMessages(sorted);
        prevCount.current = sorted.length;
        // Count messages newer than last read — if never opened, all are unread
        if (sorted.length > 0) {
          if (lastReadRef.current) {
            const newCount = sorted.filter((m) => m.created_at > lastReadRef.current!).length;
            if (newCount > 0) setUnread(newCount);
          } else {
            // Never opened chat before — show count so they know there's activity
            setUnread(sorted.length);
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Subscribe to new messages via Realtime
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase
      .channel("global-chat")
      .on(
        "postgres_changes" as "system",
        { event: "INSERT", schema: "public", table: "global_chat" } as Record<string, string>,
        (payload: { new: ChatMessage }) => {
          const msg = payload.new as ChatMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            const next = [...prev, msg];
            if (next.length > 200) return next.slice(-200);
            return next;
          });
        },
      )
      .subscribe();

    return () => {
      supabase!.removeChannel(channel);
    };
  }, []);

  // Track unread when closed, auto-scroll when open
  useEffect(() => {
    if (messages.length > prevCount.current) {
      if (!open) setUnread((u) => u + 1);
      else bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevCount.current = messages.length;
  }, [messages.length, open]);

  // Clear unread when opening + save last-read timestamp
  useEffect(() => {
    if (open) {
      setUnread(0);
      // Mark all current messages as read
      const current = messagesRef.current;
      if (current.length > 0) {
        const latest = current[current.length - 1].created_at;
        lastReadRef.current = latest;
        try {
          localStorage.setItem("cgm-chat-last-read", latest);
        } catch {
          /* noop */
        }
      }
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }, [open]);

  const send = useCallback(async () => {
    if (!supabase || !user || !input.trim() || sending) return;
    const text = input.trim().slice(0, MAX_MSG_LENGTH);
    setSending(true);
    setInput("");

    const { error } = await supabase.from("global_chat").insert({
      user_id: user.id,
      user_name: displayName || "Anonymous",
      message: text,
    });

    if (error) {
      console.warn("[chat] send error:", error.message);
      setInput(text);
    }
    setSending(false);
  }, [user, displayName, input, sending]);

  return (
    <div className="fixed bottom-4 right-4 z-overlay flex flex-col items-end gap-2">
      {open && (
        <div className="flex h-96 w-80 flex-col overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/95 shadow-2xl backdrop-blur sm:w-96">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
              </span>
              <Eyebrow as="span" className="text-brand-400">
                Global Chat
              </Eyebrow>
              <span className="text-3xs text-neutral-600">{messages.length}</span>
            </div>
            <button onClick={() => setOpen(false)} className="text-neutral-500 hover:text-white" aria-label="Close">
              <Icon name="close" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-2">
            {messages.length === 0 ? (
              <p className="py-8 text-center text-xs text-neutral-600">No messages yet. Say something!</p>
            ) : (
              <div className="flex flex-col gap-1">
                {messages.map((msg) => {
                  const isMe = msg.user_id === user?.id;
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                      {!isMe && (
                        <div className="mb-0.5 flex items-center gap-1.5">
                          <Avatar name={msg.user_name} url={null} size={16} />
                          <span className="text-3xs font-semibold text-neutral-500">{msg.user_name}</span>
                          <span className="text-4xs text-neutral-700">{formatTime(msg.created_at)}</span>
                        </div>
                      )}
                      {isMe && <span className="mb-0.5 text-4xs text-neutral-700">{formatTime(msg.created_at)}</span>}
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-1.5 text-sm ${
                          isMe ? "bg-brand-500/20 text-brand-200" : "bg-neutral-800 text-neutral-300"
                        }`}
                      >
                        {msg.message}
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {/* Input */}
          <div className="border-t border-neutral-800 px-3 py-2">
            {user ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
                className="flex gap-2"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value.slice(0, MAX_MSG_LENGTH))}
                  placeholder="Say something…"
                  aria-label="Message"
                  maxLength={MAX_MSG_LENGTH}
                  className="min-w-0 flex-1 rounded-lg bg-neutral-800 px-3 py-1.5 text-[16px] text-white placeholder-neutral-600 outline-none focus:ring-1 focus:ring-brand-500/50"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="shrink-0 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-bold text-black transition hover:bg-brand-400 disabled:opacity-40"
                >
                  Send
                </button>
              </form>
            ) : (
              <button
                onClick={() => void signInWithGoogle()}
                className="w-full rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-300 transition hover:bg-neutral-700"
              >
                Sign in to chat
              </button>
            )}
          </div>
        </div>
      )}

      {/* Floating bubble */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-12 w-12 items-center justify-center rounded-full bg-brand-500 text-xl shadow-lg transition hover:bg-brand-400 active:scale-95"
      >
        <Icon name={open ? "close" : "chat"} />
        {!open && unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-3xs font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </div>
  );
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60_000) return "now";
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)}h`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
