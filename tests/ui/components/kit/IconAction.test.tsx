/**
 * Action: using an icon-only action (src/components/kit/IconAction): a button that runs its handler, a link that
 * goes to a page of the site, or a link that opens another site in a new tab. It's named by its label for screen
 * readers, since it shows no text.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import IconAction from "@/components/kit/IconAction";
import { fireEvent, render, screen } from "../../../helpers/ui";

test("without a link it's a button named by its label, and pressing it runs the handler once", (t) => {
  let presses = 0;
  render(
    t,
    <IconAction label="Sound on" onClick={() => presses++}>
      ♪
    </IconAction>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Sound on" }));
  assert.equal(presses, 1);
});

test("with a link to a page of the site, clicking it goes there in the app (no reload)", (t) => {
  const { router } = render(
    t,
    <IconAction label="Dev Notes" href="/dev-notes">
      ✎
    </IconAction>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Dev Notes" }));
  assert.deepEqual(
    router.visits.filter(([how]) => how === "push"),
    [["push", "/dev-notes"]],
  );
});

test("with an external link it opens in a new tab and doesn't tell the other site where it came from", (t) => {
  render(
    t,
    <IconAction label="YouTube" href="https://youtube.com/@x" external>
      ▶
    </IconAction>,
  );
  const link = screen.getByRole("link", { name: "YouTube" });
  assert.deepEqual(
    [link.getAttribute("href"), link.getAttribute("target"), link.getAttribute("rel")],
    ["https://youtube.com/@x", "_blank", "noopener noreferrer"],
  );
});

test("marked external but given no link, it's still a button (there's nowhere to open)", (t) => {
  let presses = 0;
  render(
    t,
    <IconAction label="Share" external onClick={() => presses++}>
      ↗
    </IconAction>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Share" }));
  assert.equal(presses, 1);
});
