"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import Avatar from "@/components/Avatar";

interface ChatMessage {
  id: number;
  user_id: string;
  user_name: string;
  message: string;
  created_at: string;
}

const MAX_MSG_LENGTH = 500;
const PAGE_SIZE = 50;

export default function GlobalChat() {
  const { user, displayName, signInWithGoogle } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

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
        setMessages(data.reverse());
      }
    })();
    return () => { cancelled = true; };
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
            // Prevent duplicates
            if (prev.some((m) => m.id === msg.id)) return prev;
            const next = [...prev, msg];
            // Keep last 200
            if (next.length > 200) return next.slice(-200);
            return next;
          });
        }
      )
      .subscribe();

    return () => { supabase!.removeChannel(channel); };
  }, []);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (expanded) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, expanded]);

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
      setInput(text); // restore on failure
    }
    setSending(false);
  }, [user, displayName, input, sending]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const recentMessages = expanded ? messages : messages.slice(-3);

  return (
    <section className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/60 overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-neutral-900/80 transition"
      >
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
          </span>
          <span className="text-sm font-bold text-white">Global Chat</span>
          <span className="text-[10px] text-neutral-500">{messages.length} messages</span>
        </div>
        <span className="text-xs text-neutral-500">{expanded ? "▲" : "▼"}</span>
      </button>

      {/* Messages */}
      <div
        ref={listRef}
        className={`flex flex-col gap-1 px-3 overflow-y-auto transition-all ${
          expanded ? "max-h-80 pb-2" : "max-h-28 pb-2"
        }`}
      >
        {recentMessages.length === 0 && (
          <p className="py-4 text-center text-xs text-neutral-600">No messages yet. Be the first!</p>
        )}
        {recentMessages.map((msg) => (
          <div key={msg.id} className="flex items-start gap-2 py-1">
            <div className="shrink-0 mt-0.5">
              <Avatar name={msg.user_name} url={null} size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] font-bold text-amber-400 truncate max-w-[100px]">
                  {msg.user_name}
                </span>
                <span className="text-[9px] text-neutral-600 shrink-0">
                  {formatTime(msg.created_at)}
                </span>
              </div>
              <p className="text-xs text-neutral-300 break-words">{msg.message}</p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      {expanded && (
        <div className="border-t border-neutral-800 px-3 py-2">
          {user ? (
            <div className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, MAX_MSG_LENGTH))}
                onKeyDown={handleKeyDown}
                placeholder="Say something..."
                maxLength={MAX_MSG_LENGTH}
                className="flex-1 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-[16px] text-white placeholder:text-neutral-600 focus:border-amber-500 focus:outline-none"
              />
              <button
                onClick={() => void send()}
                disabled={sending || !input.trim()}
                className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-black transition hover:bg-amber-400 disabled:opacity-40"
              >
                Send
              </button>
            </div>
          ) : (
            <button
              onClick={() => void signInWithGoogle()}
              className="w-full rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-300 transition hover:bg-neutral-700"
            >
              Sign in to chat
            </button>
          )}
        </div>
      )}
    </section>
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
