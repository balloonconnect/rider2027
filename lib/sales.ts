import { call } from "./db";
export type Sale = { order: string; sale: number; amount: number; at: string; name: string };
export type Customer = { id: string; token?: string; name: string; mobile: string; at: string; state: "Added" | "Signed up" | "Checking payment" | "Paid" };
export type Payout = { id: string; amount: number; note: string; date: string };
export type SalesPage = { code: string; name: string; kind: "percent" | "rupees"; value: number; every: boolean; earned: number; paid: number; sales: Sale[]; payouts: Payout[]; customers: Customer[] };
export const sales = {
  login: (mobile: string, pin: string, key: string) => call<SalesPage | { error: "wrong" | "locked" | "off" }>("sales_login", { p_mobile: mobile, p_pin: pin, p_key: key }),
  page: (key: string) => call<SalesPage | null>("sales_page", { p_key: key }),
  logout: (key: string) => call<boolean>("sales_logout", { p_key: key }),
  add: (key: string, name: string, mobile: string) => call<SalesPage>("sales_add", { p_key: key, p_name: name, p_mobile: mobile }),
  remove: (key: string, id: string) => call<SalesPage>("sales_remove", { p_key: key, p_id: id }),
  pin: (key: string, old: string, pin: string) => call<"" | "wrong" | "locked">("sales_pin", { p_key: key, p_old: old, p_new: pin }),
  link: (code: string, token: string) => call<{ code: string; seller: string; name: string | null; mobile: string | null } | null>("sales_link", { p_code: code, p_token: token }),
};
/** Remembers for 30 days whose selling link was opened on this phone. */
const REF = "rs-ref"; export const keepRef = (code: string, seller: string) => { try { localStorage.setItem(REF, JSON.stringify({ code, seller, at: Date.now() })); } catch { /* the mobile number still matches */ } };
export const readRef = (): { code: string; seller: string } | null => { try { const x = JSON.parse(localStorage.getItem(REF) || "null"); return x && Date.now() - x.at < 30 * 86400000 ? x : null; } catch { return null; } };
export const dropRef = () => { try { localStorage.removeItem(REF); } catch { /* nothing to remove */ } };
