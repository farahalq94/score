import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { handle, type Backend } from "./core.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const backend: Backend = {
  user: async (token) => {
    const { data } = await db.auth.getUser(token);
    return data.user ? { id: data.user.id } : null;
  },
  allow: async (what, most, span) => {
    const { data, error } = await db.rpc("allow_hit", { what, most, span });
    if (error) throw new Error(error.message);
    return data === true;
  },
};

Deno.serve((req) =>
  handle(req, {
    key: Deno.env.get("OPENROUTER_API_KEY"),
    model: "anthropic/claude-sonnet-5.6",
    sites: ["https://score-kohl-theta.vercel.app"],
  }, backend),
);
