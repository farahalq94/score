// Game Night Plus payments through Tap (https://developers.tap.company).
//
//   POST /plus           {action:"checkout"}           signed-in → {url} of Tap's payment page
//   POST /plus           {action:"confirm", charge}    signed-in → {status} after coming back
//   POST /plus/webhook   Tap's notification             → the same check, without the browser
//
// Nothing a browser or a webhook says about a payment is trusted: the charge is
// always fetched again from Tap with the secret key before a pass is given.

const TAP = "https://api.tap.company/v2/charges";

export interface Payment { id: string; amount: number; currency: string }
export interface Backend {
  user(token: string): Promise<{ id: string; email: string | null } | null>;
  profileName(userId: string): Promise<string | null>;
  config(): Promise<{ accept_test: boolean }>;
  /** Null when this person has started too many payments. */
  startPayment(userId: string): Promise<Payment | null>;
  /** Counts a request; false when there were too many. */
  allow(what: string, most: number, span: string): Promise<boolean>;
  attachCharge(paymentId: string, chargeId: string): Promise<void>;
  /** userId limits the lookup to that person's own payments */
  findPayment(chargeId: string, userId?: string): Promise<Payment | null>;
  settle(paymentId: string, chargeId: string, status: string, live: boolean): Promise<string>;
}
export interface Env { tapKey?: string; sites: string[]; webhookUrl: string; fetch?: typeof fetch }

interface Charge {
  id: string; status: string; amount: number; currency: string; live_mode: boolean;
  transaction?: { url?: string }; reference?: { transaction?: string };
}

const MAX_BODY = 64_000; // far more than Tap or the app ever send
const CHARGE_ID = /^chg_[A-Za-z0-9_]{6,80}$/;
/** Tap statuses that can still change; anything else is final. */
const OPEN = new Set(["INITIATED", "IN_PROGRESS", "UNKNOWN"]);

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
  const site = env.sites.includes(origin) ? origin : env.sites[0];
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        "content-type": "application/json",
        "access-control-allow-origin": site,
        "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
        vary: "origin",
      },
    });
  if (req.method === "OPTIONS") return reply({});
  if (req.method !== "POST") return reply({ error: "method" }, 405);

  const call = env.fetch ?? fetch;
  const tap = async (path: string, init?: RequestInit): Promise<Charge> => {
    const res = await call(TAP + path, {
      ...init,
      headers: { authorization: `Bearer ${env.tapKey}`, "content-type": "application/json", accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.id) throw new Error(`Tap ${res.status}: ${JSON.stringify(body?.errors ?? null).slice(0, 300)}`);
    return body;
  };
  const check = async (chargeId: string, payment: Payment) => {
    const c = await tap(`/${chargeId}`);
    const { accept_test } = await db.config();
    const matches =
      c.id === chargeId &&
      c.reference?.transaction === payment.id &&
      Number(c.amount) === Number(payment.amount) &&
      c.currency === payment.currency;
    if (!matches) return "MISMATCH";
    if (c.status === "CAPTURED" && !c.live_mode && !accept_test) return "TEST_NOT_ACCEPTED";
    if (OPEN.has(c.status)) return c.status;
    return db.settle(payment.id, chargeId, c.status, c.live_mode === true);
  };

  try {
    if (!env.tapKey) return reply({ error: "not_ready" }, 503);
    const text = await readBody(req);
    if (text === null) return reply({ error: "too_large" }, 413);
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {} // handled below as an unknown request

    if (new URL(req.url).pathname.endsWith("/webhook")) {
      const id = typeof body?.id === "string" && CHARGE_ID.test(body.id) ? body.id : null;
      const payment = id && (await db.findPayment(id));
      if (id && payment && (await db.allow(`hook:${id}`, 20, "1 hour"))) await check(id, payment);
      return reply({ ok: true });
    }

    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
    const user = token ? await db.user(token) : null;
    if (!user?.email) return reply({ error: "sign_in" }, 401);

    if (body?.action === "checkout") {
      const started = await db.startPayment(user.id);
      if (!started) return reply({ error: "too_many" }, 429);
      const { id: paymentId, amount, currency } = started;
      const charge = await tap("", {
        method: "POST",
        body: JSON.stringify({
          amount,
          currency,
          description: "Game Night Plus - 1 year",
          customer: { first_name: (await db.profileName(user.id)) || "Player", email: user.email },
          source: { id: "src_all" },
          reference: { transaction: paymentId, order: paymentId, idempotent: paymentId },
          receipt: { email: true, sms: false },
          redirect: { url: `${site}/plus` },
          post: { url: env.webhookUrl },
        }),
      });
      const url = charge.transaction?.url;
      if (!url?.startsWith("https://")) throw new Error("Tap sent no payment page");
      await db.attachCharge(paymentId, charge.id);
      return reply({ url });
    }

    if (body?.action === "confirm") {
      const id = typeof body.charge === "string" && CHARGE_ID.test(body.charge) ? body.charge : null;
      const payment = id && (await db.findPayment(id, user.id));
      if (!id || !payment) return reply({ error: "unknown_payment" }, 404);
      if (!(await db.allow(`confirm:${user.id}`, 60, "10 minutes"))) return reply({ error: "too_many" }, 429);
      return reply({ status: await check(id, payment) });
    }
    return reply({ error: "action" }, 400);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return reply({ error: "failed" }, 502);
  }
}
