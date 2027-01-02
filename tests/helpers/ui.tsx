/**
 * Rendering for component and hook tests (tests/ui/): `render(t, <Thing />)` and `renderHook(t, () => useThing())`
 * from Testing Library, inside a fake Next.js router, unmounted when the test `t` ends. The router is a fake because
 * there's no Next server in a unit test (testing-standards §3: fake only what we can't run); it records every
 * navigation, so a test can check where a click went.
 */
import "./domGlobals";
import { cleanup, render as rtlRender, renderHook as rtlRenderHook, type RenderResult } from "@testing-library/react";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import type { TestContext } from "node:test";
import type { ReactElement, ReactNode } from "react";

export { act, fireEvent, screen, waitFor, within } from "@testing-library/react";

/** A router that goes nowhere and remembers where it was asked to go. */
export interface FakeRouter extends AppRouterInstance {
  /** Every navigation, in order: `["push", "/results"]`. */
  visits: [method: "push" | "replace" | "back" | "forward" | "refresh" | "prefetch", href?: string][];
}

export function fakeRouter(): FakeRouter {
  const visits: FakeRouter["visits"] = [];
  return {
    visits,
    push: (href) => void visits.push(["push", href]),
    replace: (href) => void visits.push(["replace", href]),
    back: () => void visits.push(["back"]),
    forward: () => void visits.push(["forward"]),
    refresh: () => void visits.push(["refresh"]),
    prefetch: (href) => void visits.push(["prefetch", href]),
  };
}

export interface PageOptions {
  /** The page's path (`usePathname`). Default `/`. */
  path?: string;
  /** The page's query (`useSearchParams`), e.g. `"category=modern-day"`. */
  search?: string;
  router?: FakeRouter;
}

function page({ path = "/", search = "", router = fakeRouter() }: PageOptions) {
  const params = new URLSearchParams(search);
  const Page = ({ children }: { children: ReactNode }) => (
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value={path}>
        <SearchParamsContext.Provider value={params}>{children}</SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>
  );
  return { Page, router };
}

/** Renders `ui` on a page; it's unmounted when the test ends. */
export function render(
  t: TestContext,
  ui: ReactElement,
  options: PageOptions = {},
): RenderResult & { router: FakeRouter } {
  const { Page, router } = page(options);
  t.after(cleanup);
  return Object.assign(rtlRender(ui, { wrapper: Page }), { router });
}

/** Runs a hook in a component on a page; `result.current` is what it returned last. Unmounted when the test ends. */
export function renderHook<Result, Props>(
  t: TestContext,
  hook: (props: Props) => Result,
  options: PageOptions & { initialProps?: Props } = {},
) {
  const { Page, router } = page(options);
  t.after(cleanup);
  return Object.assign(rtlRenderHook(hook, { wrapper: Page, initialProps: options.initialProps }), { router });
}
