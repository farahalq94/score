import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { handle, type Backend } from "./core.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
// deno-lint-ignore no-explicit-any
const ok = <T>({ data, error }: { data: T; error: any }) => {
  if (error) throw new Error(error.message);
  return data;
};

const backend: Backend = {
  user: async (token) => {
    const { data } = await db.auth.getUser(token);
    return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
  },
  profileName: async (id) => ok(await db.from("profiles").select("name").eq("owner_id", id).maybeSingle())?.name ?? null,
  config: async () => ok(await db.from("plus_config").select("accept_test").single())!,
  startPayment: async (buyer) => {
    const p = ok(await db.rpc("start_payment", { buyer }));
    return p?.id ? { id: p.id, amount: Number(p.amount), currency: p.currency } : null;
  },
  allow: async (what, most, span) => ok(await db.rpc("allow_hit", { what, most, span })) === true,
  attachCharge: async (id, charge_id) => void ok(await db.from("payments").update({ charge_id }).eq("id", id)),
  findPayment: async (charge_id, owner) => {
    let q = db.from("payments").select("id,amount,currency").eq("charge_id", charge_id);
    if (owner) q = q.eq("owner_id", owner);
    return ok(await q.maybeSingle());
  },
  settle: async (payment, charge, new_status, is_live) =>
    ok(await db.rpc("settle_payment", { payment, charge, new_status, is_live })),
};

Deno.serve((req) =>
  handle(req, {
    tapKey: Deno.env.get("TAP_SECRET_KEY"),
    sites: ["https://score-kohl-theta.vercel.app"],
    webhookUrl: `${url}/functions/v1/plus/webhook`,
  }, backend),
);
