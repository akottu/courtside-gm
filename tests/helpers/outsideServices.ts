/**
 * Fakes for the outside services API tests can't run: Resend (email) and the
 * Anthropic API (AI GM titles). useLocalStack() clears their keys and refuses
 * every request off this machine; a test that needs one runs inside
 * withFakeResend() / withFakeAnthropic(), which
 *  - set a fake key (never a real one) and put the settings back afterwards,
 *  - answer the service's own requests the way the service does, without
 *    reaching the network, and record each one so the test can check who was
 *    sent what,
 *  - pass every other request on to the fetch they wrap, so the local-only
 *    guard stays in place.
 */
import { randomUUID } from "node:crypto";

/** Runs `fn` with these settings (undefined: unset), then puts the old values back. */
export async function withEnv<T>(env: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const before = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  const set = (vars: Record<string, string | undefined>) => {
    for (const [k, v] of Object.entries(vars)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  set(env);
  try {
    return await fn();
  } finally {
    set(before);
  }
}

interface Outgoing {
  url: URL;
  method: string;
  headers: Headers;
  body: unknown;
}

async function outgoing(input: RequestInfo | URL, init?: RequestInit): Promise<Outgoing> {
  const req = new Request(input instanceof Request ? input : String(input), init);
  const text = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON: keep the text.
  }
  return { url: new URL(req.url), method: req.method, headers: req.headers, body };
}

/**
 * Runs `fn` with `globalThis.fetch` answering requests to `host` with `answer`
 * and everything else as before. The wrapper only answers while `fn` runs: a
 * client that kept a reference to it afterwards gets the wrapped fetch.
 */
async function withHost<T>(
  host: string,
  answer: (req: Outgoing) => Promise<Response> | Response,
  fn: () => Promise<T>,
): Promise<T> {
  const inner = globalThis.fetch;
  let live = true;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (!live || url.hostname !== host) return inner(input, init);
    return answer(await outgoing(input, init));
  }) as typeof fetch;
  try {
    return await fn();
  } finally {
    live = false;
    globalThis.fetch = inner;
  }
}

// ── Resend ────────────────────────────────────────────────────────────────────

export const FAKE_RESEND_KEY = "re_test_fake_key";
export const FAKE_FROM = "Courtside GM Tests <tests@example.test>";
export const FAKE_SITE = "https://site.example.test";

/** An email the route asked Resend to send (POST /emails), and the key it used. */
export interface SentEmail {
  from: string;
  to: string;
  subject: string;
  html: string;
  headers: Record<string, string>;
  apiKey: string | null;
}

/**
 * Runs `fn` with a fake Resend: RESEND_API_KEY, RESEND_FROM and
 * NEXT_PUBLIC_SITE_URL set to fakes, and every POST to api.resend.com/emails
 * answered as Resend does (200 with the new email's id). `reject(email)`
 * returning a message makes Resend refuse that one (422 with Resend's error
 * body). Returns what `fn` returned and the emails, in the order asked.
 */
export async function withFakeResend<T>(
  fn: () => Promise<T>,
  reject: (email: SentEmail) => string | null = () => null,
): Promise<{ result: T; emails: SentEmail[] }> {
  const emails: SentEmail[] = [];
  const result = await withEnv(
    {
      RESEND_API_KEY: FAKE_RESEND_KEY,
      RESEND_FROM: FAKE_FROM,
      NEXT_PUBLIC_SITE_URL: FAKE_SITE,
      RESEND_BASE_URL: undefined,
    },
    () =>
      withHost(
        "api.resend.com",
        (req) => {
          if (req.method !== "POST" || req.url.pathname !== "/emails") {
            return Response.json({ statusCode: 404, name: "not_found", message: "Not faked" }, { status: 404 });
          }
          const b = req.body as Record<string, unknown>;
          const email: SentEmail = {
            from: String(b.from),
            to: Array.isArray(b.to) ? b.to.join(",") : String(b.to),
            subject: String(b.subject),
            html: String(b.html),
            headers: (b.headers as Record<string, string> | undefined) ?? {},
            apiKey: req.headers.get("authorization")?.replace(/^Bearer /, "") ?? null,
          };
          emails.push(email);
          const refused = reject(email);
          if (refused) {
            return Response.json({ statusCode: 422, name: "validation_error", message: refused }, { status: 422 });
          }
          return Response.json({ id: randomUUID() });
        },
        fn,
      ),
  );
  return { result, emails };
}

// ── Anthropic ─────────────────────────────────────────────────────────────────

export const FAKE_ANTHROPIC_KEY = "sk-ant-test-fake-key";

/** A request the route made to the Anthropic Messages API. */
export interface AiRequest {
  model: string;
  system: string;
  /** The user message. */
  prompt: string;
  apiKey: string | null;
}

/**
 * Runs `fn` with a fake Anthropic API: ANTHROPIC_API_KEY set to a fake and
 * every POST to api.anthropic.com/v1/messages answered with `reply(request)`
 * as the model's text (a Messages API response), or, when `reply` returns
 * null, refused as a bad request (400, which the SDK doesn't retry). Returns
 * what `fn` returned and the requests, in order.
 */
export async function withFakeAnthropic<T>(
  reply: (req: AiRequest) => string | null,
  fn: () => Promise<T>,
): Promise<{ result: T; requests: AiRequest[] }> {
  const requests: AiRequest[] = [];
  const result = await withEnv({ ANTHROPIC_API_KEY: FAKE_ANTHROPIC_KEY, ANTHROPIC_BASE_URL: undefined }, () =>
    withHost(
      "api.anthropic.com",
      (req) => {
        const b = req.body as { model: string; system: string; messages: { content: string }[] };
        if (req.method !== "POST" || req.url.pathname !== "/v1/messages") {
          return Response.json(
            { type: "error", error: { type: "not_found_error", message: "Not faked" } },
            { status: 404 },
          );
        }
        const request: AiRequest = {
          model: b.model,
          system: b.system,
          prompt: b.messages[0]?.content ?? "",
          // The SDK sends the key as `x-api-key` or as a bearer token, depending on its version.
          apiKey: req.headers.get("x-api-key") ?? req.headers.get("authorization")?.replace(/^Bearer /, "") ?? null,
        };
        requests.push(request);
        const text = reply(request);
        if (text === null) {
          return Response.json(
            { type: "error", error: { type: "invalid_request_error", message: "Refused by the test" } },
            { status: 400 },
          );
        }
        return Response.json({
          id: `msg_${randomUUID().replaceAll("-", "")}`,
          type: "message",
          role: "assistant",
          model: b.model,
          content: [{ type: "text", text }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 10, output_tokens: 5 },
        });
      },
      fn,
    ),
  );
  return { result, requests };
}
