import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import HomePage from "@/components/home/HomePage";
import { COINS } from "@/lib/coins";
import { loadHomeSeed, type HomeSeed } from "@/lib/homeLoaders";

// The home page's own canonical (the root layout sets none, so other pages don't inherit it).
export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Built on the server with the public cards already filled in (drafts today,
 * featured GM, Daily Draft and Weekly Challenge standings, Franchise), and
 * rebuilt at most once a minute, so every visitor, even a first-time one,
 * gets a page that's already populated. The browser then freshens each card.
 */
export const revalidate = 60;

const DAILY_PAID = [COINS.DAILY_1ST, COINS.DAILY_2ND, COINS.DAILY_3RD, COINS.DAILY_4TH, COINS.DAILY_5TH].length;

async function seed(): Promise<HomeSeed | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !/^https?:\/\//.test(url)) return null;
  try {
    // The public (anon) client: it reads exactly what any visitor's browser can.
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    return await loadHomeSeed(db, DAILY_PAID);
  } catch {
    return null;
  }
}

export default async function Page() {
  return <HomePage seed={await seed()} />;
}
