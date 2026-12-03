/**
 * Action: an API test's code (a route, a helper) makes a network request.
 * After useLocalStack(), only this machine can be reached, and the settings for
 * real outside services (email, AI, cron secret, site address) are cleared, so
 * no test can send mail, call Anthropic or reach production.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { useLocalStack } from "../../helpers/localSupabase";

// Starting state: the shell has real-looking keys set (useLocalStack clears them when called).
process.env.RESEND_API_KEY = "re_from_the_shell";
process.env.ANTHROPIC_API_KEY = "sk-from-the-shell";
const { apiUrl, anonKey } = useLocalStack();

test("a request to the local stack goes through", async () => {
  // A one-row read: the data API's root builds its whole description and can be slow under load.
  const res = await fetch(`${apiUrl}/rest/v1/profiles?select=id&limit=1`, { headers: { apikey: anonKey } });
  assert.equal(res.ok, true);
});

test("a request anywhere else is refused before it leaves the machine", async () => {
  for (const url of [
    "https://www.courtsidegm.com/api/bots/tick",
    "https://api.resend.com/emails",
    "http://10.0.0.1/",
  ]) {
    await assert.rejects(() => fetch(url), /tests may only call the local stack/, url);
  }
});

test("outside-service keys set in the shell are cleared", () => {
  assert.equal(process.env.RESEND_API_KEY, undefined);
  assert.equal(process.env.ANTHROPIC_API_KEY, undefined);
  assert.equal(process.env.CRON_SECRET, undefined);
});
