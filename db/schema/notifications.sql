-- Add email notification preferences to the profiles table.
-- Run this in your Supabase SQL Editor.

-- 1. Add the column (default false = opt-in, not opt-out).
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_notifications boolean NOT NULL DEFAULT false;

-- 2. Allow the service role (used by the cron route) to read emails from
--    auth.users. This view joins profiles with auth to expose only the
--    fields the cron route needs, keeping the auth schema otherwise private.
CREATE OR REPLACE VIEW public.notifiable_users AS
SELECT
  p.id,
  p.display_name,
  u.email
FROM public.profiles p
JOIN auth.users u ON u.id = p.id
WHERE p.email_notifications = true
  AND u.email IS NOT NULL;

-- Grant the service role SELECT on the view so the server-side cron can query it.
GRANT SELECT ON public.notifiable_users TO service_role;

-- Revoke from anon — this view should never be accessible from the browser.
REVOKE ALL ON public.notifiable_users FROM anon, authenticated;
