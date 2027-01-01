import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || ""; const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "";
let c: SupabaseClient | null = null;
/** Only the admin signs in this way. Bikers use their private key instead. */
export const auth = () => (c ??= createClient(URL_, KEY, { auth: { flowType: "pkce", storageKey: "ridesafe-admin" } }));
export type AdminRider = { id: string; code: string; name: string; mobile: string; plate: string; vehicle: string; area: string; joined: string; ends: string; stopped: boolean; stolen: boolean; scans: number };
export type AdminOrder = { id: string; name: string; plate: string; address: string; items: string; total: number; status: string; at: string };
export type AdminData = { riders: AdminRider[]; rider_count: number; orders: AdminOrder[]; scans: { at: string; name: string; plate: string; code: string }[]; admins: string[] };
async function rpc<T>(fn: string, args?: object): Promise<T> { const { data, error } = await auth().rpc(fn, args); if (error) throw new Error(error.message); return data as T; }
export const loadAdmin = () => rpc<AdminData>("admin_data");
export const setOrderStatus = (id: string, status: string) => rpc<boolean>("admin_order_status", { p_id: id, p_status: status });
export const setStopped = (id: string, stopped: boolean) => rpc<boolean>("admin_stop", { p_id: id, p_stopped: stopped });
export async function signIn() {
  const r = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY }, signal: AbortSignal.timeout(12000) }); const s = await r.json();
  if (!s?.external?.google) throw new Error("google_off");
  const { error } = await auth().auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/admin", queryParams: { prompt: "select_account" } } }); if (error) throw error;
}
