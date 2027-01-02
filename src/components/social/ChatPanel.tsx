"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import { useEffect, useRef, useState } from "react";
import { useChat, filterProfanity, type ChatMessage } from "@/hooks/useChat";

interface ChatPanelProps {
  matchId?: string | null;
  groupId?: string | null;
  userId: string | null;
  displayName: string | null;
  /** Public lobbies filter profanity; private lobbies don't. */
  isPublic?: boolean;
  /** Tag Team: this team's own chat (0 or 1), which only its GMs see. */
  team?: number | null;
}

export default function ChatPanel({
  matchId,
  groupId,
  userId,
  displayName,
  isPublic = false,
  team = null,
}: ChatPanelProps) {
  const { messages, sendMessage, sending } = useChat({ matchId, groupId, team, userId, displayName });
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevCount = useRef(messages.length);

  // Auto-scroll when new messages arrive
  useEffect(() => {
    if (messages.length > prevCount.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevCount.current = messages.length;
  }, [messages.length]);

  // Count unread messages when closed
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!open && messages.length > 0) {
      setUnread((u) => u + 1);
    }
    if (open) setUnread(0);
  }, [messages.length, open]);

  function handleSend() {
    if (!input.trim()) return;
    void sendMessage(input);
    setInput("");
  }

  function renderBody(msg: ChatMessage) {
    return isPublic ? filterProfanity(msg.body) : msg.body;
  }

  if (!userId) return null;

  return (
    <div className="fixed bottom-4 right-4 z-overlay flex flex-col items-end gap-2">
      {open && (
        <div className="flex h-80 w-72 flex-col overflow-hidden rounded-2xl border border-line bg-panel/95 shadow-2xl backdrop-blur sm:w-80">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line px-4 py-2">
            <Eyebrow as="span" className="text-accent">
              {team === null ? "Chat" : "Team chat"}
            </Eyebrow>
            <button onClick={() => setOpen(false)} className="text-ink-faint hover:text-ink" aria-label="Close">
              <Icon name="close" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-2">
            {messages.length === 0 ? (
              <p className="py-8 text-center text-xs text-ink-dim">No messages yet. Say something!</p>
            ) : (
              <div className="flex flex-col gap-1">
                {messages.map((msg) => {
                  const isMe = msg.user_id === userId;
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                      {!isMe && (
                        <span className="mb-0.5 text-3xs font-semibold text-ink-faint">{msg.display_name}</span>
                      )}
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-1.5 text-sm ${
                          isMe ? "bg-accent-fill/20 text-accent-pale" : "bg-panel-raised text-ink-body"
                        }`}
                      >
                        {renderBody(msg)}
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-2 border-t border-line px-3 py-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Say something…"
              aria-label="Message"
              maxLength={500}
              className="min-w-0 flex-1 rounded-lg bg-panel-raised px-3 py-1.5 text-[16px] text-ink placeholder-ink-dim outline-none focus:ring-1 focus:ring-accent-line/50"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="shrink-0 rounded-lg bg-accent-fill px-3 py-1.5 text-xs font-bold text-black transition hover:bg-accent-fill-bright disabled:opacity-40"
            >
              Send
            </button>
          </form>
        </div>
      )}

      {/* Toggle button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-fill text-xl font-bold text-black shadow-lg transition hover:bg-accent-fill-bright active:scale-95"
      >
        <Icon name={open ? "close" : "chat"} />
        {!open && unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-danger-fill text-3xs font-bold text-ink">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </div>
  );
}
