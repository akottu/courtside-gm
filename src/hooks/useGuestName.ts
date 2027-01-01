"use client";

import { useCallback, useEffect, useState } from "react";
import { guestName, saveGuestName } from "@/data/challengeStorage";

/** The name a guest gave for the challenge boards, remembered in this browser; "" until they give one. */
export function useGuestName(): [string, (name: string) => void] {
  const [name, setName] = useState("");
  useEffect(() => setName(guestName() ?? ""), []);
  const set = useCallback((next: string) => {
    setName(next);
    saveGuestName(next);
  }, []);
  return [name, set];
}
