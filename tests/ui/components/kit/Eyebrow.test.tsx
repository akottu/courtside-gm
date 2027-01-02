/**
 * Action: showing a section label (src/components/kit/Eyebrow): its text in the label style, as the element the
 * page's outline needs, with the caller's colour or layout added and nothing of the style lost.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import Eyebrow from "@/components/kit/Eyebrow";
import { render, screen } from "../../../helpers/ui";

const LOOK = ["font-label", "text-xs", "uppercase", "tracking-[0.14em]"];

test("a label shows its text as a paragraph in the label style", (t) => {
  render(t, <Eyebrow>Daily draft</Eyebrow>);
  const label = screen.getByText("Daily draft");
  assert.equal(label.tagName, "P");
  assert.deepEqual(
    LOOK.filter((c) => !label.classList.contains(c)),
    [],
  );
});

test("a label that heads a section is a heading, so screen readers list it", (t) => {
  render(t, <Eyebrow as="h2">Today&apos;s puzzles</Eyebrow>);
  assert.ok(screen.getByRole("heading", { level: 2, name: "Today's puzzles" }));
});

test("each size is its own step, and the rest of the style stays", (t) => {
  const steps = { lg: "text-sm", md: "text-xs", sm: "text-2xs", xs: "text-3xs" } as const;
  for (const [size, cls] of Object.entries(steps)) {
    render(t, <Eyebrow size={size as keyof typeof steps}>{`Label ${size}`}</Eyebrow>);
    const label = screen.getByText(`Label ${size}`);
    assert.ok(label.classList.contains(cls), `${size} is ${cls}`);
    assert.ok(label.classList.contains("font-label") && label.classList.contains("tracking-[0.14em]"));
  }
});

test("a label can be a block (div) where a paragraph can't go", (t) => {
  render(t, <Eyebrow as="div">In a list</Eyebrow>);
  assert.equal(screen.getByText("In a list").tagName, "DIV");
});

test("a caller's colour and layout are added to the style, not put in place of it", (t) => {
  render(t, <Eyebrow className="text-brand-400 flex">Your move</Eyebrow>);
  const label = screen.getByText("Your move");
  assert.deepEqual(
    [...LOOK, "text-brand-400", "flex"].filter((c) => !label.classList.contains(c)),
    [],
  );
});
