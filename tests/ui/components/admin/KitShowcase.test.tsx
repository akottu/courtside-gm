/**
 * Action: looking at the UI kit page (src/components/admin/KitShowcase with the real KIT_PARTS): every kit part is a
 * section headed by its name, with each of its variants drawn and labelled.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import KitShowcase from "@/components/admin/KitShowcase";
import { KIT_PARTS } from "@/components/admin/kitParts";
import { render, screen, within } from "../../../helpers/ui";

test("every kit part has a section headed by its name, with every variant labelled in it", (t) => {
  render(t, <KitShowcase parts={KIT_PARTS} />);
  const missing = KIT_PARTS.flatMap((part) => {
    const section = screen.getByRole("region", { name: part.name });
    return part.examples
      .filter((ex) => within(section).queryByText(ex.label) === null)
      .map((ex) => `${part.name}: ${ex.label}`);
  });
  assert.deepEqual(missing, []);
});

test("the variants are the parts themselves, working: the icon actions are named buttons and links", (t) => {
  render(t, <KitShowcase parts={KIT_PARTS} />);
  const section = screen.getByRole("region", { name: "IconAction" });
  assert.ok(within(section).getByRole("button", { name: "Sound on" }));
  assert.equal(within(section).getByRole("link", { name: "YouTube" }).getAttribute("target"), "_blank");
});

test("with no parts there are no sections (nothing is drawn that the list doesn't hold)", (t) => {
  render(t, <KitShowcase parts={[]} />);
  assert.equal(screen.queryAllByRole("region").length, 0);
});
