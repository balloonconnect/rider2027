"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { SAMPLE_CODE, type Order, type Rider, type Shop } from "./data";
import { dropRef, readRef } from "./sales";
import { db, makeKey, type Mine, type Refused } from "./db";

/** Keeps a copy on this phone, so the app opens without internet, and saves every change to the database. */
export type State = { rider: Rider | null; orders: Order[]; key: string; dirty: boolean };
export type PinError = "" | "wrong" | "locked";
const refused = (m: Mine | Refused): m is Refused => "error" in m;
const KEY = "ridesafe-v1";
const EMPTY: State = { rider: null, orders: [], key: "", dirty: false };
function read(): State { try { const s = JSON.parse(localStorage.getItem(KEY) || "{}"); const real = s.rider && (s.key || s.rider.code === SAMPLE_CODE); return { rider: real ? { ...s.rider, docs: s.rider.docs || {} } : null, orders: s.orders || [], key: s.key || "", dirty: !!s.dirty }; } catch { return EMPTY; } }
function write(s: State) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }

type Store = State & {
  ready: boolean; full: boolean; saving: boolean; problem: string; sample: boolean; online: boolean;
  setRider: (p: Partial<Rider>) => void; openSample: () => void; create: (r: Rider, pin: string, lead: string, order: boolean, code?: string, plan?: string, extra?: Rider[]) => Promise<boolean>; switchTo: (vehicle: string) => Promise<void>; addVehicle: (v: Rider) => Promise<void>; removeVehicle: (id: string) => Promise<void>; login: (mobile: string, pin: string) => Promise<PinError>; setPin: (old: string, pin: string) => Promise<PinError>; logout: () => Promise<void>; newPoliceCode: () => Promise<void>; deleteNote: (token: string) => Promise<void>;
  sync: () => Promise<void>; newCode: () => Promise<void>; order: (kind: Order["kind"], qty: Record<string, number>, address: string, code?: string, plan?: string) => Promise<void>; payRef: (id: string, ref: string) => Promise<void>; refresh: () => Promise<void>; clear: () => Promise<void>;
};
/** Asks our server to send waiting alerts to the admin. The database tries again if this is missed. */
const ping = () => { fetch("/api/notify", { method: "POST", keepalive: true }).catch(() => {}); };
const pickVehicle = (v: Rider): Partial<Rider> => ({ plate: v.plate, kind: v.kind, brand: v.brand, model: v.model, colour: v.colour, theme: v.theme, insurer: v.insurer, insuranceEnds: v.insuranceEnds, bought: v.bought, words: v.words });
/** The key also says which vehicle is open: secret~vehicle. */
const base = (key: string) => key.split("~")[0];
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(EMPTY); const [ready, setReady] = useState(false); const [full, setFull] = useState(false); const [saving, setSaving] = useState(false); const [problem, setProblem] = useState(""); const busy = useRef<Promise<void> | null>(null);
  const put = useCallback((n: State) => { setFull(!write(n)); setS(n); }, []);
  const take = useCallback((key: string, m: Mine) => put({ rider: { ...m.rider, vehicles: m.vehicles }, orders: m.orders, key, dirty: false }), [put]);

  /** Sends changes one at a time. If something changed while sending, it sends again. */
  const sync = useCallback(() => {
    if (busy.current) return busy.current;
    const go = async () => {
      setSaving(true);
      try {
        for (;;) {
          const c = read(); if (!c.rider || !c.key || !c.dirty) return; const key = c.key;
          const sent = JSON.stringify(c.rider); const m = await db.save(key, c.rider); const now = read();
          if (now.key !== key) return; // deleted or replaced while sending
          if (JSON.stringify(now.rider) === sent) { setProblem(""); return take(key, m); }
        }
      } catch (e) { setProblem(String(e).includes("mobile_used") ? "mobile_used" : ""); /* stays marked as not saved, and is sent again later */ } finally { setSaving(false); busy.current = null; }
    };
    return (busy.current = go());
  }, [put, take]);

  useEffect(() => {
    const c = read(); setS(c); setReady(true);
    if (c.key && c.dirty) sync(); else if (c.key) db.mine(c.key).then((m) => m || !c.key.includes("~") ? m : db.mine(base(c.key)).then((x) => { const n = read(); if (x && n.key === c.key) put({ ...n, key: base(c.key) }); c.key = base(c.key); return x; })).then((m) => { const n = read(); if (n.key !== c.key || n.dirty) return; if (m) take(c.key, m); else put(EMPTY); /* logged out from somewhere else */ }).catch(() => {});
    const other = (e: StorageEvent) => { if (e.key === KEY) setS(read()); }; const back = () => { if (read().key) sync(); };
    addEventListener("storage", other); addEventListener("online", back); return () => { removeEventListener("storage", other); removeEventListener("online", back); };
  }, [sync, take, put]);

  const setRider = useCallback((p: Partial<Rider>) => { const c = read(); if (!c.rider) return; const real = c.rider.code !== SAMPLE_CODE; put({ ...c, rider: { ...c.rider, ...p }, dirty: real }); if (real && c.key) sync(); }, [put, sync]);
  const settled = async () => { await sync(); const c = read(); if (!c.key || c.dirty) throw new Error("not_saved"); return c.key; };
  const value: Store = {
    ...s, ready, full, saving, problem, setRider, sample: s.rider?.code === SAMPLE_CODE, online: !!s.key && !s.dirty,
    openSample: () => import("./data").then(({ SAMPLE }) => put({ ...EMPTY, rider: structuredClone(SAMPLE) })),
    /** Saves the rider, then asks for the first-year order. True when the order was made too. */
    create: async (r, pin, lead, o, code, plan, extra = []) => { const key = makeKey(); take(key, await db.signUp(key, pin, r, lead, readRef()?.code)); dropRef(); try { for (const v of extra) take(key, await db.addVehicle(key, pickVehicle(v))); if (!o) return false; take(key, await db.order(key, "plan", {}, r.address, code, plan)); ping(); return true; } catch { return false; } },
    login: async (mobile, pin) => { const k = makeKey(); const m = await db.login(mobile, pin, k); if (refused(m)) return m.error; take(k, m); return ""; },
    setPin: async (old, pin) => { const k = await settled(); const m = await db.setPin(k, old, pin); if (refused(m)) return m.error; take(k, m); return ""; },
    logout: async () => { const k = read().key; if (k) { await settled(); await db.logout(k); } try { localStorage.removeItem(KEY); } catch { /* nothing to remove */ } setS(EMPTY); },
    newPoliceCode: async () => { const k = await settled(); take(k, await db.policeCode(k)); },
    deleteNote: async (token) => { const k = await settled(); take(k, await db.deleteNote(k, token)); },
    switchTo: async (id) => { const k = `${base(await settled())}~${id}`; const m = await db.mine(k); if (!m) throw new Error("not_found"); take(k, m); },
    addVehicle: async (v) => { const k = await settled(); take(k, await db.addVehicle(k, pickVehicle(v))); },
    removeVehicle: async (id) => { const k = await settled(); const m = await db.removeVehicle(k, id); take(k.endsWith("~" + id) ? base(k) : k, m); },
    sync,
    newCode: async () => { const k = await settled(); take(k, await db.newCode(k)); },
    order: async (kind, qty, address, code, plan) => { const k = await settled(); take(k, await db.order(k, kind, qty, address, code, plan)); ping(); },
    payRef: async (id, ref) => { const k = await settled(); take(k, await db.payRef(k, id, ref)); ping(); },
    refresh: async () => { const k = await settled(); const m = await db.mine(k); if (m) take(k, m); },
    clear: async () => { await busy.current; const c = read(); if (c.key) await db.remove(c.key); try { localStorage.removeItem(KEY); } catch { /* nothing to remove */ } setS(EMPTY); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useStore = () => { const c = useContext(Ctx); if (!c) throw new Error("StoreProvider is missing"); return c; };

let shopCache: Shop | null = null;
/** Prices, UPI ID and whether orders are open. null while loading, "failed" without internet. */
export function useShop(): Shop | null | "failed" {
  const [s, setS] = useState<Shop | null | "failed">(shopCache);
  useEffect(() => { db.shop().then((x) => { shopCache = x; setS(x); }).catch(() => setS((o) => o || "failed")); }, []);
  return s;
}
