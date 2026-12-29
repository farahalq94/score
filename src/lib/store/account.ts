import { supabase } from "./adapters";

/** Things about the signed-in account that live outside the synced tables. */
export interface FriendRequest {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}
export interface Plus {
  /** Whether games other than Uno need a pass at the moment. */
  required: boolean;
  expiresAt: string | null;
  price: number;
  currency: string;
}
export interface Account {
  requests: FriendRequest[];
  plus: Plus;
}
export const noAccount: Account = { requests: [], plus: { required: false, expiresAt: null, price: 5, currency: "KWD" } };

/** Code the app shows when the database refuses something (see 0003_accounts_and_plus.sql). */
export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function loadAccount(): Promise<Account> {
  const [requests, plus] = await Promise.all([
    rpc<FriendRequest[]>("my_requests"),
    rpc<{ required: boolean; expires_at: string | null; price: number; currency: string }[]>("my_plus"),
  ]);
  const p = plus?.[0];
  return {
    requests: requests ?? [],
    plus: p ? { required: p.required, expiresAt: p.expires_at, price: Number(p.price), currency: p.currency } : noAccount.plus,
  };
}

export async function saveMyProfile(fields: { name?: string; username?: string; avatar?: string | null }): Promise<"ok" | "taken" | "failed"> {
  const { error } = await supabase().from("profiles").upsert(fields, { onConflict: "owner_id" });
  if (!error) return "ok";
  console.error(error);
  return error.code === "23505" ? "taken" : "failed";
}

/** Payment service: supabase/functions/plus */
export async function plusApi(body: Record<string, unknown>): Promise<{ url?: string; status?: string; error?: string }> {
  const { data, error } = await supabase().functions.invoke("plus", { body });
  if (!error) return data;
  const res = (error as { context?: Response }).context;
  try {
    return await res!.json();
  } catch {
    return { error: "failed" };
  }
}

/**
 * Finds payments that were started but never confirmed (the page was closed
 * before coming back, or Tap's message got lost) and asks Tap about them again.
 * True when one of them turns out to be paid.
 */
export async function recoverPayments(): Promise<boolean> {
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data } = await supabase()
    .from("payments")
    .select("charge_id")
    .eq("status", "STARTED")
    .not("charge_id", "is", null)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(5);
  const results = await Promise.all((data ?? []).map((p) => plusApi({ action: "confirm", charge: p.charge_id })));
  return results.some((r) => r.status === "CAPTURED");
}

// An invite opened before signing up is remembered until it is answered.
const INVITE = "game-night:invite";
export const pendingInvite = {
  get: () => localStorage.getItem(INVITE),
  set: (code: string) => localStorage.setItem(INVITE, code),
  clear: () => localStorage.removeItem(INVITE),
};
