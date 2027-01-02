/**
 * Action: light or dark on the page (src/hooks/useTheme): the browser's saved choice read back and put on
 * <html data-theme>, a new choice saved and applied at once, and dark with no switch while light isn't allowed (the
 * preview is off).
 */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { useTheme } from "@/hooks/useTheme";
import { THEME_KEY, THEME_PREVIEW_KEY } from "@/domain/site/theme";
import { act, renderHook, waitFor } from "../../helpers/ui";

const html = () => document.documentElement.getAttribute("data-theme");
afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

test("with the preview on, a saved Light is read back and put on <html>, and picking Dark saves and applies it", async (t) => {
  localStorage.setItem(THEME_PREVIEW_KEY, "1");
  localStorage.setItem(THEME_KEY, "light");
  const { result } = renderHook(t, () => useTheme());
  await waitFor(() => assert.equal(result.current.theme, "light"));
  assert.equal(result.current.allowed, true);
  assert.equal(html(), "light");
  act(() => result.current.setChoice("dark"));
  await waitFor(() => assert.equal(html(), "dark"));
  assert.equal(localStorage.getItem(THEME_KEY), "dark");
  assert.equal(result.current.choice, "dark");
});

test("without the preview, a saved Light still shows dark and the switch isn't offered", async (t) => {
  localStorage.setItem(THEME_KEY, "light");
  const { result } = renderHook(t, () => useTheme());
  await waitFor(() => assert.equal(result.current.choice, "light"));
  assert.equal(result.current.allowed, false);
  assert.equal(result.current.theme, "dark");
  assert.equal(html(), "dark");
});

test("turning the preview on from one hook reaches another on the page, and off takes light away again", async (t) => {
  localStorage.setItem(THEME_KEY, "light");
  const kit = renderHook(t, () => useTheme());
  const menu = renderHook(t, () => useTheme());
  act(() => kit.result.current.setPreview(true));
  await waitFor(() => assert.equal(menu.result.current.theme, "light"));
  act(() => kit.result.current.setPreview(false));
  await waitFor(() => assert.equal(menu.result.current.allowed, false));
  assert.equal(html(), "dark");
  assert.equal(localStorage.getItem(THEME_PREVIEW_KEY), null);
});
