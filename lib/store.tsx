"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { SAMPLE_CODE, type Order, type Rider, type Shop } from "./data";
import { db, makeKey, type Mine } from "./db";

/** Keeps a copy on this phone, so the app opens without internet, and saves every change to the database. */
export type State = { rider: Rider | null; orders: Order[]; key: string; dirty: boolean };
const KEY = "ridesafe-v1";
const EMPTY: State = { rider: null, orders: [], key: "", dirty: false };
function read(): State { try { const s = JSON.parse(localStorage.getItem(KEY) || "{}"); return { rider: s.rider || null, orders: s.orders || [], key: s.key || "", dirty: !!s.dirty }; } catch { return EMPTY; } }
function write(s: State) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }

type Store = State & {
  ready: boolean; full: boolean; saving: boolean; sample: boolean; online: boolean;
  setRider: (p: Partial<Rider>) => void; openSample: () => void; create: (r: Rider, order: boolean) => Promise<boolean>; openKey: (k: string) => Promise<boolean>;
  sync: () => Promise<void>; newCode: () => Promise<void>; order: (kind: Order["kind"], qty: Record<string, number>, address: string) => Promise<void>; payRef: (id: string, ref: string) => Promise<void>; refresh: () => Promise<void>; clear: () => Promise<void>;
};
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(EMPTY); const [ready, setReady] = useState(false); const [full, setFull] = useState(false); const [saving, setSaving] = useState(false); const busy = useRef<Promise<void> | null>(null);
  const put = useCallback((n: State) => { setFull(!write(n)); setS(n); }, []);
  const take = useCallback((key: string, m: Mine) => put({ rider: m.rider, orders: m.orders, key, dirty: false }), [put]);

  /** Sends changes one at a time. If something changed while sending, it sends again. */
  const sync = useCallback(() => {
    if (busy.current) return busy.current;
    const go = async () => {
      setSaving(true);
      try {
        for (;;) {
          const c = read(); if (!c.rider || c.rider.code === SAMPLE_CODE || !c.dirty) return;
          const key = c.key || makeKey(); if (!c.key) put({ ...c, key });
          const sent = JSON.stringify(c.rider); const m = await db.save(key, c.rider); const now = read();
          if (now.key !== key) return; // deleted or replaced while sending
          if (JSON.stringify(now.rider) === sent) return take(key, m);
        }
      } catch { /* stays marked as not saved, and is sent again later */ } finally { setSaving(false); busy.current = null; }
    };
    return (busy.current = go());
  }, [put, take]);

  useEffect(() => {
    const c = read(); setS(c); setReady(true);
    if (c.key && c.dirty) sync(); else if (c.key) db.mine(c.key).then((m) => { const n = read(); if (m && n.key === c.key && !n.dirty) take(c.key, m); }).catch(() => {});
    const other = (e: StorageEvent) => { if (e.key === KEY) setS(read()); }; const back = () => { if (read().key) sync(); };
    addEventListener("storage", other); addEventListener("online", back); return () => { removeEventListener("storage", other); removeEventListener("online", back); };
  }, [sync, take]);

  const setRider = useCallback((p: Partial<Rider>) => { const c = read(); if (!c.rider) return; const real = c.rider.code !== SAMPLE_CODE; put({ ...c, rider: { ...c.rider, ...p }, dirty: real }); if (real && c.key) sync(); }, [put, sync]);
  const settled = async () => { await sync(); const c = read(); if (!c.key || c.dirty) throw new Error("not_saved"); return c.key; };
  const value: Store = {
    ...s, ready, full, saving, setRider, sample: s.rider?.code === SAMPLE_CODE, online: !!s.key && !s.dirty,
    openSample: () => import("./data").then(({ SAMPLE }) => put({ ...EMPTY, rider: structuredClone(SAMPLE) })),
    /** Saves the rider, then asks for the first-year order. True when the order was made too. */
    create: async (r, o) => { const key = makeKey(); take(key, await db.save(key, r)); if (!o) return false; try { take(key, await db.order(key, "plan", {}, r.address)); return true; } catch { return false; } },
    openKey: async (k) => { const m = await db.mine(k); if (m) take(k, m); return !!m; },
    sync: async () => { const c = read(); if (c.rider && !c.key) put({ ...c, dirty: true }); await sync(); },
    newCode: async () => { const k = await settled(); take(k, await db.newCode(k)); },
    order: async (kind, qty, address) => { const k = await settled(); take(k, await db.order(k, kind, qty, address)); },
    payRef: async (id, ref) => { const k = await settled(); take(k, await db.payRef(k, id, ref)); },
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
