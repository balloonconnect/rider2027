import type { Catalog, Order, Rider, Shop } from "./data";
import type { Offer } from "./offers";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || ""; const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "";
let c: SupabaseClient | null = null;
/** Only the admin signs in this way. Owners use their mobile number and PIN. */
export const auth = () => (c ??= createClient(URL_, KEY, { auth: { flowType: "pkce", storageKey: "ridesafe-admin" } }));
export type AdminRider = { id: string; code: string; name: string; mobile: string; plate: string; vehicle: string; area: string; address: string; kind: string; joined: string; ends: string; stopped: boolean; paused: boolean; pending: boolean; account: string | null; planId?: string | null; sellerId?: string | null; stolen: boolean; scans: number };
export type Lead = { id: string; name: string; mobile: string; plate: string; vehicle: string; step: string; status: "New" | "Contacted"; at: string };
export type AdminOrder = Order & { riderId: string; planId?: string | null; qty: Record<string, number>; name: string; mobile: string; plate: string; code: string; words: string; colour: string; seller?: string | null; commission?: number | null };
export type AdminData = { riders: AdminRider[]; rider_count: number; vehicle_count: number; orders: AdminOrder[]; scans: { at: string; name: string; plate: string; code: string }[]; leads: Lead[]; log: { at: string; who: string; what: string }[]; admins: string[]; settings: Shop };
async function rpc<T>(fn: string, args?: object): Promise<T> { const { data, error } = await auth().rpc(fn, args); if (error) throw new Error(error.message); return data as T; }
export const loadAdmin = () => rpc<AdminData>("admin_data");
export const saveOrder = (id: string, status: string, tracking: string | null = null) => rpc<boolean>("admin_order", { p_id: id, p_status: status, p_tracking: tracking });
export const saveSettings = (d: Shop) => rpc<Shop>("admin_settings", { p_data: d });
export const setStopped = (id: string, stopped: boolean) => rpc<boolean>("admin_stop", { p_id: id, p_stopped: stopped });
export const adminRider = (id: string) => rpc<Rider>("admin_rider", { p_id: id });
export const adminSaveRider = (id: string | null, d: Rider, ends: string, pin: string) => rpc<string>("admin_save_rider", { p_id: id, p_data: d, p_ends: ends, p_pin: pin });
export const adminPlan = (id: string, on: boolean, ends: string, plan: string | null) => rpc<boolean>("admin_plan_set", { p_id: id, p_on: on, p_ends: ends, p_plan: plan });
export const adminGive = (id: string, plan: string, amount: number, ends: string, address: string) => rpc<string>("admin_give", { p_id: id, p_plan: plan, p_amount: amount, p_ends: ends, p_address: address });
export const adminPlanShow = (id: string, on: boolean) => rpc<boolean>("admin_plan_show", { p_id: id, p_on: on });
export const adminPapers = () => rpc<import("./db").PaperAsk[]>("admin_papers");
export const adminPaper = (id: string, docs: string[]) => rpc<boolean>("admin_paper", { p_id: id, p_docs: docs });
export const adminAddVehicle = (id: string, d: Partial<Rider>) => rpc<string>("admin_add_vehicle", { p_id: id, p_data: d });
type Seen = { sid: string; ip: string | null; device: string | null; at: string };
export type Safety = { reports: import("./db").Report[]; requests: (Seen & { id: string; owner: string; plate: string; qr: string; name: string; mobile: string; reason: string; message: string; lat: number | null; lng: number | null; acc: number | null; consent: { location: boolean; withdrawn?: string }; status: string; auto?: boolean; selfie?: boolean; answer?: "" | "Accepted" | "Declined"; by?: string; answeredAt?: string | null; told: number })[]; visits: (Seen & { plate: string; qr: string })[]; alerts: { id: number; kind: string; plate: string | null; sid: string | null; ip: string | null; detail: string; open: boolean; at: string }[]; blocks: { id: number; key: string; plate: string | null; until: string; why: string }[] };
export const adminSafety = () => rpc<Safety>("admin_safety");
export const adminSelfie = (id: string) => rpc<string | null>("admin_selfie", { p_id: id });
export const adminRequest = (id: string, ok: boolean) => rpc<boolean>("admin_request", { p_id: id, p_ok: ok });
export const adminGuard = (what: string, id: string, days = 0) => rpc<boolean>("admin_guard", { p_do: what, p_id: id, p_days: days });
export type OfferRow = Offer & { id: string; code: string; starts: string; most: number | null; on: boolean; used: number };
export type Entry = { id: string; kind: "income" | "expense"; amount: number; category: string; note: string; date: string; order: string | null; payout?: boolean; gone: boolean };
export type PlanRow = import("./data").Plan & { on: boolean; sold: number };
export type Business = { plans: PlanRow[]; phones: number; offers: OfferRow[]; ledger: Entry[] };
export const adminBusiness = () => rpc<Business>("admin_business");
export const adminOffer = (id: string | null, d: object) => rpc<boolean>("admin_offer", { p_id: id, p_data: d });
export const adminOfferDelete = (id: string) => rpc<boolean>("admin_offer_delete", { p_id: id });
export const adminEntry = (id: string | null, d: object) => rpc<boolean>("admin_entry", { p_id: id, p_data: d });
export const adminEntryDelete = (id: string) => rpc<boolean>("admin_entry_delete", { p_id: id });
export type Seller = import("./sales").SalesPage & { id: string; mobile: string; active: boolean; sold: number };
export const adminSellers = () => rpc<Seller[]>("admin_sellers");
export const adminSeller = (id: string | null, d: object, pin: string) => rpc<boolean>("admin_seller", { p_id: id, p_data: d, p_pin: pin });
export const adminPayout = (id: string, amount: number, date: string, note: string) => rpc<boolean>("admin_payout", { p_id: id, p_amount: amount, p_date: date, p_note: note });
export const adminPayoutDelete = (id: string) => rpc<boolean>("admin_payout_delete", { p_id: id });
export const adminSoldBy = (id: string, seller: string | null) => rpc<boolean>("admin_sold_by", { p_id: id, p_seller: seller });
export const adminPackage = (id: string | null, d: object) => rpc<boolean>("admin_package", { p_id: id, p_data: d });
export const adminPackageDelete = (id: string) => rpc<boolean>("admin_package_delete", { p_id: id });
export const adminPush = (s: PushSubscriptionJSON) => rpc<boolean>("admin_push", { p_sub: s });
export const adminNewCode = (id: string) => rpc<string>("admin_new_code", { p_id: id });
export const adminDelete = (kind: "rider" | "order" | "lead", id: string) => rpc<boolean>("admin_delete", { p_kind: kind, p_id: id });
export const adminLead = (id: string, status: Lead["status"]) => rpc<boolean>("admin_lead", { p_id: id, p_status: status });
export const adminOrderEdit = (id: string, address: string, total: number) => rpc<boolean>("admin_order_edit", { p_id: id, p_address: address, p_total: total });
export const adminOrder = (owner: string, kind: Order["kind"], qty: object, address: string, plan: string | null = null) => rpc<string>("admin_new_order", { p_id: owner, p_kind: kind, p_qty: qty, p_address: address, p_plan: plan });
export const adminCatalog = (d: Catalog) => rpc<boolean>("admin_catalog", { p_data: d });

type Google = { accounts: { id: { initialize: (o: object) => void; renderButton: (el: HTMLElement, o: object) => void; disableAutoSelect: () => void } } };
const google = () => (window as unknown as { google?: Google }).google;
let script: Promise<void> | null = null;
const loadGoogle = () => (script ??= new Promise<void>((ok, no) => {
  const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = () => ok();
  s.onerror = () => { script = null; s.remove(); no(new Error("no_google")); }; document.head.appendChild(s);
}));
/** Shows Google's own button. It gives back a signed token, which Supabase checks with Google's public keys, so no client secret is stored anywhere. */
export async function googleButton(el: HTMLElement, done: () => void, fail: (e: unknown) => void) {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  const hashed = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce))), (b) => b.toString(16).padStart(2, "0")).join("");
  await loadGoogle(); const g = google(); if (!g) throw new Error("no_google");
  g.accounts.id.initialize({ client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID, nonce: hashed, auto_select: false, callback: async (r: { credential: string }) => {
    try { const { error } = await auth().auth.signInWithIdToken({ provider: "google", token: r.credential, nonce }); if (error) throw error; done(); } catch (e) { fail(e); }
  } });
  el.replaceChildren(); g.accounts.id.renderButton(el, { theme: "filled_blue", size: "large", text: "signin_with", shape: "rectangular", width: Math.min(400, el.clientWidth || 320) });
}
