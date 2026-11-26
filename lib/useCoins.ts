"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

interface CoinState {
  coins: number;
  purchasedPools: string[];
  purchasedCosmetics: string[];
  unlockedPools: string[];
  loading: boolean;
  refresh: () => void;
}

export function useCoins(): CoinState {
  const { user } = useAuth();
  const [coins, setCoins] = useState(0);
  const [purchasedPools, setPurchasedPools] = useState<string[]>([]);
  const [purchasedCosmetics, setPurchasedCosmetics] = useState<string[]>([]);
  const [unlockedPools, setUnlockedPools] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user || !supabase) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("coins, purchased_pools, purchased_cosmetics, unlocked_pools")
      .eq("id", user.id)
      .single();

    if (data) {
      setCoins((data.coins as number) ?? 0);
      setPurchasedPools((data.purchased_pools as string[]) ?? []);
      setPurchasedCosmetics((data.purchased_cosmetics as string[]) ?? []);
      setUnlockedPools((data.unlocked_pools as string[]) ?? []);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  return { coins, purchasedPools, purchasedCosmetics, unlockedPools, loading, refresh: load };
}
