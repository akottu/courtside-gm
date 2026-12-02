// Runs the browser smoke test (tests/e2e/smoke/drafts.mjs) in a visible Chrome window,
// slowed down so a person can watch it play.
//
//   BASE_URL=http://localhost:3130 node .claude/skills/write-tests/scripts/headed.mjs
//   SLOW_MO=500 BASE_URL=... node .claude/skills/write-tests/scripts/headed.mjs
//
// Uses the installed Google Chrome (channel "chrome") in a temporary profile,
// because only Playwright's headless browser is downloaded on this machine.
import { chromium } from "playwright";

const slowMo = Number(process.env.SLOW_MO ?? 250);
const launch = chromium.launch.bind(chromium);
chromium.launch = (options = {}) => launch({ ...options, headless: false, channel: "chrome", slowMo });

await import("../../../../tests/e2e/smoke/drafts.mjs");
