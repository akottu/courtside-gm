/**
 * Action: showing a mode's or a pool's name (src/components/kit/ModeName): its text in the mode font, at one of its
 * sizes, in its kind's colour on a neutral surface (1v1 amber, Solo rose, Group lime, Puzzle violet) or in the
 * caller's colour without a kind, with the caller's layout added and nothing of the style lost.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import ModeName from "@/components/kit/ModeName";
import { render, screen } from "../../../helpers/ui";

/** Each kind's colour class: a theme token (kit/theme.css; tests/config/themeTokens.test.ts pins its values). */
const KIND_CLASS = {
  "1v1": "text-kind-1v1",
  Solo: "text-kind-solo",
  Group: "text-kind-group",
  Puzzle: "text-kind-puzzle",
};
const kindClasses = (el: HTMLElement) => Array.from(el.classList).filter((c) => c.startsWith("text-kind-"));

test("a name is in the mode font and takes its line's size by default", (t) => {
  render(t, <ModeName>Throwback</ModeName>);
  const name = screen.getByText("Throwback");
  assert.equal(name.tagName, "SPAN");
  assert.ok(name.classList.contains("font-mode"));
  assert.deepEqual(
    Array.from(name.classList).filter((c) => c.startsWith("text-")),
    [],
  );
});

test("each kind colours its mode's name, and a name without a kind has no kind colour", (t) => {
  const kinds = ["1v1", "Solo", "Group", "Puzzle"] as const;
  for (const kind of kinds) {
    render(t, <ModeName kind={kind}>{`Mode ${kind}`}</ModeName>);
    assert.deepEqual(kindClasses(screen.getByText(`Mode ${kind}`)), [KIND_CLASS[kind]], kind);
  }
  render(t, <ModeName className="text-white">Play again card</ModeName>);
  const white = screen.getByText("Play again card");
  assert.deepEqual(kindClasses(white), []);
  assert.ok(white.classList.contains("text-white"));
});

test("each size is its own step, and the font stays", (t) => {
  const steps = {
    xl: "text-xl",
    lg: "text-lg",
    md: "sm:text-base",
    sm: "text-sm",
    xs: "text-[13px]",
  } as const;
  for (const [size, cls] of Object.entries(steps)) {
    render(t, <ModeName size={size as keyof typeof steps}>{`Size ${size}`}</ModeName>);
    const name = screen.getByText(`Size ${size}`);
    assert.ok(name.classList.contains(cls), `${size} has ${cls}`);
    assert.ok(name.classList.contains("font-mode"), `${size} keeps the mode font`);
  }
});

test("a home card's heading is an h2, and the caller's layout and style are added, not put in place", (t) => {
  render(
    t,
    <ModeName as="h2" id="play-h" size="xl" kind="Solo" className="mt-0.5 flex" style={{ opacity: 0.5 }}>
      Gauntlet
    </ModeName>,
  );
  const name = screen.getByRole("heading", { level: 2, name: "Gauntlet" });
  assert.equal(name.id, "play-h");
  assert.deepEqual(
    ["font-mode", "text-xl", "font-extrabold", "mt-0.5", "flex"].filter((c) => !name.classList.contains(c)),
    [],
  );
  assert.equal(name.style.opacity, "0.5");
  assert.deepEqual(kindClasses(name), ["text-kind-solo"]);
});
