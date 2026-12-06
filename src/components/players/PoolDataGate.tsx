"use client";

import CenteredMessage from "@/components/ui/CenteredMessage";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { usePoolData } from "@/hooks/usePoolData";

/**
 * Shows its page once the player pools have loaded (public/data, fetched once
 * and kept by the browser), and the page's outline until then. Wrap any page
 * that uses players: the pools aren't in pages' JavaScript.
 */
export default function PoolDataGate({ children }: { children: React.ReactNode }) {
  const { ready, failed } = usePoolData();
  if (failed)
    return (
      <CenteredMessage title="The players didn't load">Check your connection, then reload the page.</CenteredMessage>
    );
  return ready ? <>{children}</> : <PageSkeleton />;
}
