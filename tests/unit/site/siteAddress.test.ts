/**
 * Action: the server writes a link to the site or an email's sender (siteAddress / emailFrom in src/server/config.ts):
 * the deployment's setting when there is one, else the one address in src/content/site.ts.
 */
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { emailFrom, siteAddress } from "@/server/config";
import { EMAIL_FROM, SITE_URL } from "@/content/site";

function withEnv(t: TestContext, env: Record<string, string | undefined>) {
  const before = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  const set = (vals: Record<string, string | undefined>) => {
    for (const [k, v] of Object.entries(vals)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  set(env);
  t.after(() => set(before));
}

// ── Happy ───────────────────────────────────────────────────────────

test("a deployment's NEXT_PUBLIC_SITE_URL is the address links use", (t) => {
  withEnv(t, { NEXT_PUBLIC_SITE_URL: "https://preview.example.app" });
  assert.equal(siteAddress(), "https://preview.example.app");
});

test("a deployment's RESEND_FROM is the emails' sender", (t) => {
  withEnv(t, { RESEND_FROM: "Tester <t@example.app>" });
  assert.equal(emailFrom(), "Tester <t@example.app>");
});

// ── Sad: no setting ─────────────────────────────────────────────────

test("without NEXT_PUBLIC_SITE_URL, links use the bare domain https://courtsidegm.com", (t) => {
  withEnv(t, { NEXT_PUBLIC_SITE_URL: undefined });
  assert.equal(siteAddress(), SITE_URL);
  assert.equal(siteAddress(), "https://courtsidegm.com");
});

test("without RESEND_FROM, emails come from updates@ the site's domain", (t) => {
  withEnv(t, { RESEND_FROM: undefined });
  assert.equal(emailFrom(), EMAIL_FROM);
  assert.equal(emailFrom(), "Courtside GM <updates@courtsidegm.com>");
});

// ── Invalid input ───────────────────────────────────────────────────

test("an empty setting counts as none (no links to '/match/…' without a host)", (t) => {
  withEnv(t, { NEXT_PUBLIC_SITE_URL: "", RESEND_FROM: "" });
  assert.equal(siteAddress(), SITE_URL);
  assert.equal(emailFrom(), EMAIL_FROM);
});

test("a trailing slash on the setting is dropped, so paths don't get '//'", (t) => {
  withEnv(t, { NEXT_PUBLIC_SITE_URL: "https://courtsidegm.com//" });
  assert.equal(`${siteAddress()}/profile`, "https://courtsidegm.com/profile");
});
