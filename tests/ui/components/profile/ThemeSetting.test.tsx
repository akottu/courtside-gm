/**
 * Action: choosing light or dark on the profile (src/components/profile/ThemeSetting, drawn by DeviceSetting): hidden
 * while light isn't allowed (no preview), then System, Light and Dark as one radio group, a tap saving the choice
 * and putting it on <html>.
 */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import ThemeSetting from "@/components/profile/ThemeSetting";
import { THEME_KEY, THEME_PREVIEW_KEY } from "@/domain/site/theme";
import { fireEvent, render, screen, waitFor } from "../../../helpers/ui";

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

test("with the preview on, System is picked until someone taps Light, which is saved and shown", async (t) => {
  localStorage.setItem(THEME_PREVIEW_KEY, "1");
  render(t, <ThemeSetting />);
  const group = await screen.findByRole("radiogroup", { name: "Light or dark" });
  const radios = Array.from(group.querySelectorAll('[role="radio"]')).map((r) => r.textContent);
  assert.deepEqual(radios, ["System", "Light", "Dark"]);
  assert.equal(screen.getByRole("radio", { name: "System" }).getAttribute("aria-checked"), "true");
  assert.ok(screen.getByText(/Follows your device's setting/));
  fireEvent.click(screen.getByRole("radio", { name: "Light" }));
  await waitFor(() => assert.equal(document.documentElement.getAttribute("data-theme"), "light"));
  assert.equal(localStorage.getItem(THEME_KEY), "light");
  assert.equal(screen.getByRole("radio", { name: "Light" }).getAttribute("aria-checked"), "true");
  assert.ok(screen.getByText(/Always light/));
});

test("without the preview the switch isn't there, so players can't reach light yet", async (t) => {
  localStorage.setItem(THEME_KEY, "light");
  const { container } = render(t, <ThemeSetting />);
  await waitFor(() => assert.equal(document.documentElement.getAttribute("data-theme"), "dark"));
  assert.equal(container.textContent, "");
  assert.equal(screen.queryByRole("radiogroup"), null);
});
