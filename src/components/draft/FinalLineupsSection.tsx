import type { ReactNode } from "react";
import Eyebrow from "@/components/kit/Eyebrow";

/** The "Final lineups" section of a results screen: its heading, then the lineups it's given (FinalLineups). */
export default function FinalLineupsSection({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="lineups-h" className="flex flex-col gap-3">
      <Eyebrow as="h2" className="text-neutral-400" id="lineups-h">
        Final lineups
      </Eyebrow>
      {children}
    </section>
  );
}
