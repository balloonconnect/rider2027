import type { DocKind, Order, PublicRider, Rider, Shop } from "./data";
/** Every call to the Supabase database goes through here. The publishable key is safe to show; the tables cannot be read with it. */
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || ""; const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "";
export type Refused = { error: "wrong" | "locked" };
export type Mine = { rider: Rider; orders: Order[] };
async function call<T>(fn: string, body: object): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.message || "http_" + r.status);
  const t = await r.text(); return (t ? JSON.parse(t) : null) as T;
}
export const db = {
  save: (key: string, rider: Rider) => call<Mine>("save_rider", { p_key: key, p_data: rider }),
  mine: (key: string) => call<Mine | null>("my_rider", { p_key: key }),
  newCode: (key: string) => call<Mine>("replace_code", { p_key: key }),
  shop: () => call<Shop>("shop", {}),
  /** The database works out the price. */
  order: (key: string, kind: Order["kind"], qty: Record<string, number>, address: string) => call<Mine>("place_order", { p_key: key, p_kind: kind, p_qty: qty, p_address: address }),
  payRef: (key: string, id: string, ref: string) => call<Mine>("pay_ref", { p_key: key, p_id: id, p_ref: ref }),
  signUp: (key: string, pin: string, rider: Rider, lead: string) => call<Mine>("sign_up", { p_key: key, p_pin: pin, p_data: rider, p_lead: lead }),
  login: (mobile: string, pin: string, key: string) => call<Mine | Refused>("login", { p_mobile: mobile, p_pin: pin, p_key: key }),
  setPin: (key: string, old: string, pin: string) => call<Mine | Refused>("set_pin", { p_key: key, p_old: old, p_new: pin }),
  logout: (key: string) => call<null>("logout", { p_key: key }),
  policeCode: (key: string) => call<Mine>("new_police_code", { p_key: key }),
  lead: (id: string, d: { name: string; mobile: string; plate: string; vehicle: string; step: string }) => call<{ used: boolean }>("save_lead", { p_id: id, p_data: d }),
  police: (code: string, pin: string, name: string, badge: string) => call<{ docs: { kind: DocKind; link: string }[] } | { error: "none" | "locked" | "wrong" }>("police_docs", { p_code: code, p_pin: pin, p_name: name, p_badge: badge }),
  remove: (key: string) => call<boolean>("delete_rider", { p_key: key }),
  /** Only counts. Nobody waits for it. */
  counted: (code: string) => { fetch(`${URL_}/rest/v1/rpc/count_scan`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ p_code: code }), keepalive: true }).catch(() => {}); },
  scan: (code: string) => call<PublicRider | null>("scan", { p_code: code }),
};
/** A random private key that opens one rider's account. It is made on the phone and only its hash is stored in the database. */
export const makeKey = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
