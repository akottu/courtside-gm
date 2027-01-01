"use client";

import { track as vercelTrack } from "@vercel/analytics";
import { getAccessToken } from "./getAccessToken";
import { LANDING_REFERRER_KEY } from "@/domain/draft/firstDraft";

/**
 * Funnel tracking: does a visitor start a draft, finish it, share it, and
 * come back? Events go to our own funnel_events table (see
 * db/schema/09-site.sql and /admin/funnel), and are mirrored to Vercel
 * Analytics and GA4 where those accept custom events.
 *
 * A visitor is an anonymous id kept in this browser; nothing else about them
 * is sent. Nothing is tracked on localhost, for crawlers, for the admin
 * account (see GaInternalTag), or on a device opted out with ?notrack=1
 * (undo with ?notrack=0). Bots never run in a browser, so they're never counted.
 */

export type FunnelEvent =
  | "visit"
  | "came_back"
  | "draft_started"
  | "draft_finished"
  | "shared"
  | "share_opened"
  | "first_draft_shown";
type Props = Record<string, string | number | boolean | null>;

const VID_KEY = "cgm-vid";
const FIRST_KEY = "cgm-first-day";
const LAST_KEY = "cgm-last-visit-day";
const OPT_OUT_KEY = "cgm-no-track";
const OPEN_KEY = "cgm-open-drafts";

let adminSession = false;
let signedIn = false;

/** Called once auth is known. */
export function setTrackingSignedIn(value: boolean) {
  signedIn = value;
}

/** The admin's own sessions are never counted. */
export function markAdminSession() {
  adminSession = true;
}

function get(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function set(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

export function trackingEnabled(): boolean {
  if (typeof window === "undefined") return false;
  if (adminSession || get(OPT_OUT_KEY) === "1") return false;
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local")) return false;
  if (navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(navigator.userAgent))
    return false;
  return true;
}

/** This browser's anonymous id (also used to count one poll vote per browser). */
export function visitorId(): string {
  let id = get(VID_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    set(VID_KEY, id);
  }
  return id;
}

/** Today as a day number (UTC), so "came back" means a later calendar day. */
const dayNumber = (t = Date.now()) => Math.floor(t / 86_400_000);

/** Where in the site an event happened: the first path segment, with the CPU draft and its results page as one place. */
export function placeOf(pathname: string): string {
  const seg = pathname.split("/")[1] || "home";
  if (seg === "draft" || seg === "results") return "cpu";
  return seg;
}

export function track(event: FunnelEvent, props: Props = {}) {
  if (!trackingEnabled()) return;
  const day = dayNumber();
  const first = Number(get(FIRST_KEY)) || day;
  const body = JSON.stringify({
    vid: visitorId(),
    event,
    path: window.location.pathname.slice(0, 120),
    props: { ...props, signed_in: signedIn, days_since_first: day - first },
  });
  try {
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/track", blob)) {
      void fetch("/api/track", {
        method: "POST",
        body,
        headers: { "content-type": "application/json" },
        keepalive: true,
      }).catch(() => {});
    }
  } catch {}
  try {
    vercelTrack(event, props);
  } catch {}
  try {
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    w.gtag?.("event", event, props);
  } catch {}
}

/** Where a visit came from: a tagged link's ?utm_source= (e.g. "itch"), else the referring site. */
function visitSource(): string | null {
  try {
    const utm = new URLSearchParams(window.location.search).get("utm_source");
    if (utm && /^[a-z0-9_.-]{1,40}$/i.test(utm)) return utm.toLowerCase();
  } catch {
    // Fall back to the referrer below.
  }
  return referrerHost();
}

function referrerHost(): string | null {
  try {
    // A first visit moved into its first draft (FirstVisitGate) kept where it came from: the draft page's own
    // referrer is the home page.
    let landed: string | null = null;
    try {
      landed = sessionStorage.getItem(LANDING_REFERRER_KEY);
      if (landed !== null) sessionStorage.removeItem(LANDING_REFERRER_KEY);
    } catch {
      landed = null; // Session storage blocked: the page's own referrer it is.
    }
    const from = landed ?? document.referrer;
    if (!from) return null;
    const host = new URL(from).hostname;
    return host === window.location.hostname ? null : host.replace(/^www\./, "").slice(0, 60);
  } catch {
    return null;
  }
}

/**
 * Once per calendar day: a visit, plus came_back when it isn't the visitor's
 * first day. Browsers that had already played before tracking began are
 * marked known_before_tracking, so they can be told apart from new visitors.
 */
export function trackVisit() {
  if (!trackingEnabled()) return;
  const today = dayNumber();
  if (Number(get(LAST_KEY)) === today) return;
  let firstRaw = get(FIRST_KEY);
  const isNew = !firstRaw;
  if (isNew) {
    firstRaw = String(today);
    set(FIRST_KEY, firstRaw);
  }
  set(LAST_KEY, String(today));
  const days = today - Number(firstRaw);
  const known = isNew && Boolean(get("cgm-tutorial-seen") || get("cgm-gauntlet-run") || get("cgm-last-setup"));
  track("visit", {
    place: placeOf(window.location.pathname),
    new_visitor: isNew,
    known_before_tracking: known,
    referrer: visitSource(),
  });
  if (days > 0) track("came_back", { days });
}

// ── Drafts ─────────────────────────────────────────────────────────────
// A draft counts as started at the first bid or pass, and as finished when
// its result shows for the same place. Open drafts are remembered in
// localStorage, so an async game finished days later still pairs up, and
// opening an old result (a saved game, a reload) never counts as a finish.

type OpenDrafts = Record<string, number>;
const OPEN_TTL = 21 * 86_400_000;

function openDrafts(): OpenDrafts {
  try {
    const all = JSON.parse(get(OPEN_KEY) ?? "{}") as OpenDrafts;
    const now = Date.now();
    for (const k of Object.keys(all)) if (now - all[k] > OPEN_TTL) delete all[k];
    return all;
  } catch {
    return {};
  }
}

const draftKey = (pathname: string) => (placeOf(pathname) === "cpu" ? "/draft" : pathname);

/**
 * A first draft's board is on screen: how long it took from the start of the page load (ms), so the funnel can
 * tell a guest who never saw the board from one who saw it and didn't bid. Once per page load.
 */
let firstDraftShown = false;
export function trackFirstDraftShown() {
  if (typeof window === "undefined" || firstDraftShown) return;
  firstDraftShown = true;
  track("first_draft_shown", { ms: Math.round(performance.now()) });
}

/** At every bid or pass; only the first in a draft sends anything. */
export function trackDraftStarted() {
  if (typeof window === "undefined") return;
  const key = draftKey(window.location.pathname);
  const open = openDrafts();
  if (open[key]) return;
  open[key] = Date.now();
  set(OPEN_KEY, JSON.stringify(open));
  track("draft_started", { place: placeOf(key) });
}

/** When a result shows. Sends only if this browser started that draft. */
export function trackDraftFinished(extra: Props = {}) {
  if (typeof window === "undefined") return;
  const key = draftKey(window.location.pathname);
  const open = openDrafts();
  const started = open[key];
  if (!started) return;
  delete open[key];
  set(OPEN_KEY, JSON.stringify(open));
  track("draft_finished", { place: placeOf(key), minutes: Math.round((Date.now() - started) / 60_000), ...extra });
}

/** A share, copied link or invite. */
export function trackShare(what: "card" | "score" | "challenge" | "invite" | "profile" | "video" | "rank") {
  if (typeof window === "undefined") return;
  track("shared", { what, place: placeOf(window.location.pathname) });
}

/** A result's "more ways to share" menu opened: with the shares, it tells looking-and-leaving from never looking. */
export function trackShareMenuOpened() {
  if (typeof window === "undefined") return;
  track("share_opened", { place: placeOf(window.location.pathname) });
}

/** ?notrack=1 opts this browser out for good; ?notrack=0 opts back in. */
export function applyOptOutParam() {
  try {
    const v = new URLSearchParams(window.location.search).get("notrack");
    if (v === "1") set(OPT_OUT_KEY, "1");
    if (v === "0") set(OPT_OUT_KEY, null);
  } catch {}
}

/**
 * Whether the signed-in player is an admin (asked of the server, so no email
 * lives in the code). False when signed out or the server can't say.
 */
export async function fetchIsAdmin(): Promise<boolean> {
  const token = await getAccessToken();
  if (!token) return false;
  try {
    const res = await fetch("/api/account/admin", { headers: { authorization: `Bearer ${token}` } });
    const body = (await res.json().catch(() => null)) as { admin?: unknown } | null;
    return res.ok && body?.admin === true;
  } catch {
    // Offline or the server is down: treat as a player; at worst one admin visit is counted.
    return false;
  }
}
