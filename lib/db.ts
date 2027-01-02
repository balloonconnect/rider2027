import type { Offer } from "./offers";
import type { Check } from "./guard";
import type { Contact, DocKind, VehicleInfo, Order, PublicRider, Rider, Shop } from "./data";
/** Every call to the Supabase database goes through here. The publishable key is safe to show; the tables cannot be read with it. */
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || ""; const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "";
export type Ask = { id: string; plate?: string; name: string; mobile: string; reason: string; message: string; lat: number | null; lng: number | null; acc: number | null; device?: string; ip?: string | null; session?: string; same?: number; opens?: number; consent?: { location: boolean; withdrawn?: string }; status: "New" | "Seen" | "Done" | "Withdrawn"; auto?: boolean; selfie?: boolean; answer?: "" | "Accepted" | "Declined"; by?: string; answeredAt?: string | null; told: number; at: string };
/** Kept for a year, for a police complaint. */
/** One IP address: each time it opened a page or asked for the family. */
export type Hist = { ip: string; opens: number; asks: number; browsers: number; vehicles: number; first: string; last: string; times: { at: string; plate: string; device: string; browser: string; reason: string; who: string }[] };
export type Report = { no: string; note: string; records: Ask[]; hash: string; at: string; owner: string; mobile: string; plate: string; vehicle: string; qr: string };
export type MyAsks = { requests: Ask[]; reports: Report[]; phones: number; family: string[] };
/** Someone asked to see the papers of one vehicle. */
export type PaperAsk = { id: string; role: "Police" | "Hospital" | "Someone else"; name: string; mobile: string; place: string; status: "Waiting" | "Allowed" | "Refused" | "Ended"; docs: DocKind[]; have: DocKind[]; by: string; until: string | null; opened: string | null; ip: string | null; at: string; owner: string; ownerMobile: string; plate: string };
export type PaperState = { status: PaperAsk["status"]; docs?: { kind: DocKind; link: string }[]; until?: string };
export type Found = { code: string; first: string; vehicle: string };
export type Note = { text: string; photo: string | null; voice: string | null; at: string; first: string; plate: string };
export type Refused = { error: "wrong" | "locked" };
export type Mine = { rider: Rider; vehicles?: VehicleInfo[]; orders: Order[] };
export async function call<T>(fn: string, body: object, wait = 15000): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(wait) });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.message || "http_" + r.status);
  const t = await r.text(); return (t ? JSON.parse(t) : null) as T;
}
export const db = {
  save: (key: string, rider: Rider) => call<Mine>("save_rider", { p_key: key, p_data: rider }),
  mine: (key: string) => call<Mine | null>("my_rider", { p_key: key }),
  newCode: (key: string) => call<Mine>("replace_code", { p_key: key }),
  shop: () => call<Shop>("shop", {}),
  /** The database works out the price. */
  order: (key: string, kind: Order["kind"], qty: Record<string, number>, address: string, code = "", plan: string | null = null) => call<Mine>("place_order", { p_key: key, p_kind: kind, p_qty: qty, p_address: address, p_code: code, p_plan: plan || null }),
  checkOffer: (code: string, kind: string) => call<Offer | { error: "busy" | "none" }>("check_offer", { p_code: code, p_kind: kind }),
  payRef: (key: string, id: string, ref: string) => call<Mine>("pay_ref", { p_key: key, p_id: id, p_ref: ref }),
  signUp: (key: string, pin: string, rider: Rider, lead: string, ref = "") => call<Mine>("sign_up", { p_key: key, p_pin: pin, p_data: rider, p_lead: lead, p_ref: ref }),
  login: (mobile: string, pin: string, key: string) => call<Mine | Refused>("login", { p_mobile: mobile, p_pin: pin, p_key: key }),
  setPin: (key: string, old: string, pin: string) => call<Mine | Refused>("set_pin", { p_key: key, p_old: old, p_new: pin }),
  logout: (key: string) => call<null>("logout", { p_key: key }),
  policeCode: (key: string) => call<Mine>("new_police_code", { p_key: key }),
  lead: (id: string, d: { name: string; mobile: string; plate: string; vehicle: string; step: string }) => call<{ used: boolean }>("save_lead", { p_id: id, p_data: d }),
  police: (code: string, pin: string, name: string, badge: string) => call<{ docs: { kind: DocKind; link: string }[] } | { error: "none" | "locked" | "wrong" }>("police_docs", { p_code: code, p_pin: pin, p_name: name, p_badge: badge }),
  remove: (key: string) => call<boolean>("delete_rider", { p_key: key }),
  /** The common QR asks for the number plate. */
  findPlate: (plate: string, sid: string) => call<Found[] | { error: "busy" | "blocked" }>("find_plate", { p_plate: plate, p_sid: sid }),
  sendNote: (code: string, text: string, photo: string | null, voice: string | null) => call<string>("send_note", { p_code: code, p_text: text, p_photo: photo, p_voice: voice }, 60000),
  note: (token: string) => call<Note | null>("get_note", { p_token: token }, 30000),
  deleteNote: (key: string, token: string) => call<Mine>("delete_note", { p_key: key, p_token: token }),
  /** Opens the page after a scan. Family numbers are not in it until this browser has sent a contact request. */
  open: (code: string, sid: string, key: string) => call<PublicRider | { error: "blocked" | "busy" } | null>("open_page", { p_code: code, p_sid: sid, p_key: key }),
  addVehicle: (key: string, v: Partial<Rider>) => call<Mine>("add_vehicle", { p_key: key, p_data: v }),
  removeVehicle: (key: string, id: string) => call<Mine>("remove_vehicle", { p_key: key, p_id: id }),
  askPapers: (code: string, sid: string, d: object) => call<{ token: string } | { error: "blocked" | "busy" | "off" | "check" | "consent" | "details" }>("ask_papers", { p_code: code, p_sid: sid, p_data: d }),
  papersStatus: (token: string) => call<PaperState | null>("papers_status", { p_token: token }),
  myPapers: (key: string) => call<PaperAsk[]>("my_papers", { p_key: key }),
  myPaper: (key: string, id: string, docs: DocKind[]) => call<PaperAsk[]>("my_paper", { p_key: key, p_id: id, p_docs: docs }),
  newCheck: () => call<Check | { error: "busy" }>("new_check", {}),
  askContact: (code: string, sid: string, d: object) => call<{ token: string; phones: number; contacts: Contact[] } | { error: "blocked" | "busy" | "off" | "check" | "consent" | "details" }>("ask_contact", { p_code: code, p_sid: sid, p_data: d }),
  askStatus: (token: string) => call<{ told: number; status: string } | null>("ask_status", { p_token: token }),
  askWithdraw: (token: string) => call<boolean>("ask_withdraw", { p_token: token }),
  myAsks: (key: string) => call<MyAsks>("my_requests", { p_key: key }),
  seen: (key: string) => call<MyAsks>("my_request", { p_key: key, p_id: null, p_do: "Seen" }),
  myHistory: (key: string) => call<Hist[]>("my_history", { p_key: key }),
  mySelfie: (key: string, id: string) => call<string | null>("my_selfie", { p_key: key, p_id: id }),
  report: (key: string, ids: string[], note: string) => call<MyAsks>("my_report", { p_key: key, p_ids: ids, p_note: note }),
  savePush: (key: string, s: PushSubscriptionJSON) => call<boolean>("save_push", { p_key: key, p_sub: s }),
  familyLink: (key: string, mobile: string) => call<string>("family_link", { p_key: key, p_mobile: mobile }),
  familyPage: (token: string) => call<{ first: string; plate: string; requests: Ask[] } | null>("family_page", { p_token: token }),
  familyPush: (token: string, s: PushSubscriptionJSON) => call<boolean>("family_push", { p_token: token, p_sub: s }),
};
/** A random private key that opens one rider's account. It is made on the phone and only its hash is stored in the database. */
export const makeKey = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
