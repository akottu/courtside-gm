/**
 * Action: the results screen's "Final lineups" section (src/components/draft/FinalLineupsSection): a heading that
 * names the section for screen readers, around the lineups it's given.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import FinalLineupsSection from "@/components/draft/FinalLineupsSection";
import { render, screen } from "../../../helpers/ui";

test("the section is named by its heading and holds the lineups", (t) => {
  render(
    t,
    <FinalLineupsSection>
      <p>Your Squad</p>
    </FinalLineupsSection>,
  );
  const section = screen.getByRole("region", { name: "Final lineups" });
  assert.ok(section.textContent?.includes("Your Squad"));
  assert.ok(screen.getByRole("heading", { level: 2, name: "Final lineups" }));
});
