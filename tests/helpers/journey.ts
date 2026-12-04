/**
 * Browser journeys (tests/e2e/journeys/): the real app, started by
 * `npm run test:journeys` against the local Supabase stack, driven by Playwright.
 *
 * Signing in: the app uses Supabase's implicit sign-in flow, where Google sends
 * the player back with the session in the URL fragment and the browser client
 * picks it up on load. `signedInPage` signs a new test player in for real (a
 * password sign-in on the local sign-in service) and opens the app with that
 * session in the fragment: everything after Google is the app's real path.
 */
import { randomUUID } from "node:crypto";
import { after, before } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { uniqueTag, useLocalStack } from "./localSupabase";

export const BASE_URL = (process.env.BASE_URL ?? "").replace(/\/$/, "");
if (!BASE_URL) throw new Error("BASE_URL isn't set: run journeys with `npm run test:journeys`.");

/** Full URL of an app path. */
export const appUrl = (path: string) => `${BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;

export interface JourneyPage {
  page: Page;
  context: BrowserContext;
  /** Uncaught errors in the page so far ("<url>: <message>"). */
  pageErrors: string[];
  /** The player signed in on this page, if any. */
  player?: { id: string; email: string };
}

/**
 * One browser per test file, closed after it. Call at the top of the file:
 *   const browser = useBrowser();
 * then `browser()` inside tests.
 */
export function useBrowser(): () => Browser {
  let browser: Browser | null = null;
  before(async () => {
    browser = await chromium.launch({ headless: process.env.HEADED !== "1" });
  });
  after(async () => {
    await browser?.close();
  });
  return () => {
    if (!browser) throw new Error("useBrowser(): the browser isn't open yet (call it inside a test).");
    return browser;
  };
}

/**
 * A fresh browser context (its own storage) with page errors collected. The
 * draft tutorial is marked seen, and so is the new-player welcome unless
 * `onboarded: false` (for journeys about those dialogs).
 */
async function freshPage(browser: Browser, { onboarded = true } = {}): Promise<JourneyPage> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript((onboarded: boolean) => {
    localStorage.setItem("courtside-gm-tutorial-seen", "1");
    if (onboarded) localStorage.setItem("cgm-onboarded", "1");
  }, onboarded);
  const page = await context.newPage();
  // next dev compiles a page on its first visit, which can take many seconds.
  page.setDefaultTimeout(60_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(`${page.url()}: ${e.message}`));
  return { page, context, pageErrors };
}

/** A signed-out visitor's page. */
export const visitorPage = (browser: Browser) => freshPage(browser);

/**
 * Starting state: a new player (real account on the local stack, signed in with
 * a password) whose browser has the session, as after coming back from Google.
 * Resolves once the header shows them signed in. The name starts with a unique
 * tag: a new player's GM name is its first word and last initial, and one another
 * account already has makes the app ask them to choose a name (ChooseGmName).
 */
export async function signedInPage(
  browser: Browser,
  name = `${uniqueTag()} GM`,
  options: { onboarded?: boolean } = {},
): Promise<JourneyPage> {
  const { admin, apiUrl, anonKey } = useLocalStack();
  const email = `${randomUUID()}@example.test`;
  const password = randomUUID();
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (created.error || !created.data.user) throw new Error(`createUser: ${created.error?.message}`);
  const client = createClient(apiUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(`signIn: ${error?.message}`);
  const s = data.session;

  const jp = await freshPage(browser, options);
  const fragment = new URLSearchParams({
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_in: String(s.expires_in),
    expires_at: String(s.expires_at ?? Math.floor(Date.now() / 1000) + s.expires_in),
    token_type: "bearer",
    type: "magiclink",
  });
  await jp.page.goto(`${appUrl("/")}#${fragment}`);
  await jp.page.getByRole("button", { name: "Account menu" }).waitFor({ state: "visible" });
  return { ...jp, player: { id: created.data.user.id, email } };
}

/** Throws if the page has had an uncaught error. Call at the end of each step that matters. */
export function assertNoPageErrors(jp: JourneyPage, step: string): void {
  if (jp.pageErrors.length > 0) throw new Error(`${step}: uncaught page error(s):\n  ${jp.pageErrors.join("\n  ")}`);
}
