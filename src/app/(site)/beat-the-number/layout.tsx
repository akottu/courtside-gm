import PoolDataGate from "@/components/players/PoolDataGate";

/** The page uses players: it waits for the pool data (src/components/players/PoolDataGate). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <PoolDataGate>{children}</PoolDataGate>;
}
