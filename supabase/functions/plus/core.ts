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
  config(): Promise<{ price: number; currency: string; accept_test: boolean }>;
  createPayment(userId: string, amount: number, currency: string): Promise<string>;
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

const CHARGE_ID = /^chg_[A-Za-z0-9_]{6,80}$/;
/** Tap statuses that can still change; anything else is final. */
const OPEN = new Set(["INITIATED", "IN_PROGRESS", "UNKNOWN"]);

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
    const body = await req.json().catch(() => null);

    if (new URL(req.url).pathname.endsWith("/webhook")) {
      const id = typeof body?.id === "string" && CHARGE_ID.test(body.id) ? body.id : null;
      const payment = id && (await db.findPayment(id));
      if (id && payment) await check(id, payment);
      return reply({ ok: true });
    }

    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
    const user = token ? await db.user(token) : null;
    if (!user?.email) return reply({ error: "sign_in" }, 401);

    if (body?.action === "checkout") {
      const { price, currency } = await db.config();
      const paymentId = await db.createPayment(user.id, price, currency);
      const charge = await tap("", {
        method: "POST",
        body: JSON.stringify({
          amount: price,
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
      return reply({ status: await check(id, payment) });
    }
    return reply({ error: "action" }, 400);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return reply({ error: "failed" }, 502);
  }
}
