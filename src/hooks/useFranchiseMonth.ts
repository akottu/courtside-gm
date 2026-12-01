"use client";

import { fetchFranchiseMonth } from "@/data/franchise";
import { useAsync } from "./useAsync";

/** A finished Franchise month's results (loaded when `month` changes). */
export function useFranchiseMonth(month: string) {
  return useAsync(() => fetchFranchiseMonth(month), [month]);
}
