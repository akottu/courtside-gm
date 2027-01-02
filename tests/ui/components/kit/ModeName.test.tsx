/**
 * Action: showing a mode's or a pool's name (src/components/kit/ModeName): its text in the mode font, at one of its
 * sizes, in its kind's colour on a neutral surface (1v1 amber, Solo rose, Group lime, Puzzle violet) or in the
 * caller's colour without a kind, with the caller's layout added and nothing of the style lost.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import ModeName from "@/components/kit/ModeName";
import { KIND_COLORS } from "@/domain/modes/modes";
import { render, screen } from "../../../helpers/ui";

/** happy-dom reports a style colour as written; compare hex strings case-blind. */
const colorOf = (el: HTMLElement) => el.style.color.toLowerCase();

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

test("each kind colours its mode's name, and a name without a kind has no colour of its own", (t) => {
  const kinds = ["1v1", "Solo", "Group", "Puzzle"] as const;
  for (const kind of kinds) {
    render(t, <ModeName kind={kind}>{`Mode ${kind}`}</ModeName>);
    assert.equal(colorOf(screen.getByText(`Mode ${kind}`)), KIND_COLORS[kind].toLowerCase(), kind);
  }
  assert.equal(new Set(kinds.map((k) => KIND_COLORS[k])).size, kinds.length, "every kind has its own colour");
  render(t, <ModeName className="text-white">Play again card</ModeName>);
  const white = screen.getByText("Play again card");
  assert.equal(white.style.color, "");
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
  assert.equal(colorOf(name), KIND_COLORS.Solo.toLowerCase());
});
