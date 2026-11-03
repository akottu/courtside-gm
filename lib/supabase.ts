import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Both of these are read literally (not via a computed key) so that Next can
// inline them into the client bundle at build time.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Supabase is entirely optional: with no credentials the CPU game still plays
// start to finish, auth UI stays hidden, and results simply aren't saved. The
// placeholder check keeps a .env.local copied verbatim from the example file
// from blowing up createClient with an invalid URL.
function looksConfigured(url: string | undefined, key: string | undefined): boolean {
  if (!url || !key) return false;
  if (!/^https?:\/\//.test(url)) return false;
  return !url.includes("your-project-url") && !key.includes("your-anon-key");
}

export const isSupabaseConfigured = looksConfigured(SUPABASE_URL, SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL as string, SUPABASE_ANON_KEY as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // The OAuth redirect comes back with the session in the URL fragment,
        // which the client picks up on load. Implicit flow keeps auth fully
        // client-side — no /auth/callback route exchanging a code server-side.
        detectSessionInUrl: true,
        flowType: "implicit",
      },
    })
  : null;
