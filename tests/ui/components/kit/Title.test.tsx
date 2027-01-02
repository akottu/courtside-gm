/**
 * Action: showing a page's or a screen's title (src/components/kit/Title): its text in the title style, as the
 * page's heading, at one of its three sizes, with the caller's colour or layout added and nothing of the style lost.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import Title from "@/components/kit/Title";
import { render, screen } from "../../../helpers/ui";

const LOOK = ["font-title", "font-extrabold"];

test("a title is the page's h1 in the title style, at the page size", (t) => {
  render(t, <Title>NBA player pools</Title>);
  const title = screen.getByRole("heading", { level: 1, name: "NBA player pools" });
  assert.deepEqual(
    [...LOOK, "text-[30px]", "sm:text-[34px]"].filter((c) => !title.classList.contains(c)),
    [],
  );
});

test("each size is its own step, and the rest of the style stays", (t) => {
  const steps = { hero: "sm:text-[40px]", page: "sm:text-[34px]", message: "text-2xl" } as const;
  for (const [size, cls] of Object.entries(steps)) {
    render(t, <Title size={size as keyof typeof steps}>{`Title ${size}`}</Title>);
    const title = screen.getByText(`Title ${size}`);
    assert.ok(title.classList.contains(cls), `${size} has ${cls}`);
    assert.deepEqual(
      LOOK.filter((c) => !title.classList.contains(c)),
      [],
    );
  }
});

test("a title inside a page that has its h1 can be an h2 or a paragraph", (t) => {
  render(t, <Title as="h2">Terms of use</Title>);
  assert.ok(screen.getByRole("heading", { level: 2, name: "Terms of use" }));
  render(t, <Title as="p">Champions</Title>);
  assert.equal(screen.getByText("Champions").tagName, "P");
});

test("a caller's colour and layout are added to the style, not put in place of it", (t) => {
  render(t, <Title className="text-lime-200 mt-2">The Cut</Title>);
  const title = screen.getByText("The Cut");
  assert.deepEqual(
    [...LOOK, "text-lime-200", "mt-2"].filter((c) => !title.classList.contains(c)),
    [],
  );
});
