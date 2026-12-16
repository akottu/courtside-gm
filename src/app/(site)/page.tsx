import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import FirstVisitGate from "@/components/home/FirstVisitGate";
import HomePage from "@/components/home/HomePage";
import { getAdminClient } from "@/server/supabaseAdmin";
import { COINS } from "@/domain/progression/coins";
import { loadHomeSeed, type HomeSeed } from "@/data/homeLoaders";

// The home page's own canonical (the root layout sets none, so other pages don't inherit it).
export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Built on the server with the public cards already filled in (drafts today,
 * featured GM, Daily Draft and Weekly Challenge standings, Franchise), and
 * rebuilt at most every half hour, so every visitor, even a first-time one,
 * gets a page that's already populated. The browser then freshens each card.
 * Each rebuild reads yesterday's games and every board, about a second of
 * Vercel CPU (4 hours a month on the free plan); every five minutes made the
 * home page Vercel's biggest cost, so not more often.
 */
export const revalidate = 1800;

const DAILY_PAID = [COINS.DAILY_1ST, COINS.DAILY_2ND, COINS.DAILY_3RD, COINS.DAILY_4TH, COINS.DAILY_5TH].length;

async function seed(): Promise<HomeSeed | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !/^https?:\/\//.test(url)) return null;
  try {
    // The server's client where there is one (Franchise money needs it); else the public one.
    const db = getAdminClient() ?? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    return await loadHomeSeed(db, DAILY_PAID);
  } catch {
    return null;
  }
}

export default async function Page() {
  return (
    <>
      <FirstVisitGate />
      <HomePage seed={await seed()} builtAt={Date.now()} />
    </>
  );
}
