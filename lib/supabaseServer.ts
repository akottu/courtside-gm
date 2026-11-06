import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * A server-side Supabase client that uses the service-role key.
 * Only import this from API routes / server components — never from client code.
 * Returns null if the required env vars aren't set.
 */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
