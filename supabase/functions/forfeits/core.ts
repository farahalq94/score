// Forfeit ideas written by AI, through OpenRouter (https://openrouter.ai/docs).
//
//   POST /forfeits   {game, kind, team, result, avoid}   signed-in → {forfeits: [{en, ar}]}
//
// The app falls back to its ready-made forfeits whenever this answers with an error.

import { FORMAT, messages, readAsk, readIdeas } from "./prompt.ts";

const API = "https://openrouter.ai/api/v1/chat/completions";

export interface Backend {
  user(token: string): Promise<{ id: string } | null>;
  /** Counts a request; false when there were too many. */
  allow(what: string, most: number, span: string): Promise<boolean>;
}
export interface Env { key?: string; model: string; sites: string[]; fetch?: typeof fetch }

const MAX_BODY = 16_000; // far more than the app ever sends

/** The request's text, or null as soon as it grows past the limit. */
async function readBody(req: Request): Promise<string | null> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  return new Blob(parts as BlobPart[]).text();
}

export async function handle(req: Request, env: Env, db: Backend): Promise<Response> {
  const origin = req.headers.get("origin") ?? "";
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        "content-type": "application/json",
        "access-control-allow-origin": env.sites.includes(origin) ? origin : env.sites[0],
        "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
        vary: "origin",
      },
    });
  if (req.method === "OPTIONS") return reply({});
  if (req.method !== "POST") return reply({ error: "method" }, 405);

  try {
    if (!env.key) return reply({ error: "not_ready" }, 503);
    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
    const user = token ? await db.user(token) : null;
    if (!user) return reply({ error: "sign_in" }, 401);

    const text = await readBody(req);
    if (text === null) return reply({ error: "too_large" }, 413);
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {} // an empty request still gets ideas for any game night

    // One person can't use up everyone's credit, and nobody can run up a bill.
    if (!(await db.allow(`forfeits:${user.id}`, 40, "1 day"))) return reply({ error: "too_many" }, 429);
    if (!(await db.allow("forfeits:all", 1000, "1 day"))) return reply({ error: "too_many" }, 429);

    const res = await (env.fetch ?? fetch)(API, {
      method: "POST",
      headers: { authorization: `Bearer ${env.key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: env.model, messages: messages(readAsk(body)), response_format: FORMAT, reasoning: { effort: "low" }, max_tokens: 3000 }),
      signal: AbortSignal.timeout(25_000),
    });
    const answer = await res.json().catch(() => null);
    if (!res.ok || answer?.error) throw new Error(`OpenRouter ${res.status}: ${String(answer?.error?.message ?? "").slice(0, 200)}`);
    const forfeits = readIdeas(answer?.choices?.[0]?.message?.content);
    if (forfeits.length < 3) throw new Error(`Only ${forfeits.length} usable ideas`);
    return reply({ forfeits });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return reply({ error: "failed" }, 502);
  }
}
