-- In-app notifications for match invites, turn alerts, weekly challenges, etc.
-- Run this in your Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.in_app_notifications (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL,          -- 'match_invite', 'your_turn', 'challenge_available', 'friend_request', 'match_complete'
  title text NOT NULL,         -- Short headline: "akottu invited you to a match"
  body text,                   -- Optional detail line
  link text,                   -- Where to go when tapped: "/match/abc-123"
  read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Index for fast per-user queries
CREATE INDEX IF NOT EXISTS in_app_notifications_user_idx
  ON public.in_app_notifications (user_id, read, created_at DESC);

-- RLS: users can only see and update their own notifications
ALTER TABLE public.in_app_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own notifications"
  ON public.in_app_notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users update own notifications"
  ON public.in_app_notifications FOR UPDATE
  USING (auth.uid() = user_id);

-- Service role inserts bypass RLS, no INSERT policy needed.

NOTIFY pgrst, 'reload schema';
