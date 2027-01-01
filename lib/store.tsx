"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { SAMPLE, SAMPLE_CODE, type Order, type Rider } from "./data";
import { Offline, rpc } from "./db";
import { addYear, newCode, today } from "./util";

/**
 * ALL of a biker's saved data goes through this file. It lives in the database, and a copy stays on
 * this phone so the app opens at once and keeps working without internet.
 * There is no login: the secret key in the private link (/app#k=...) opens the biker's details.
 * A rider without a key is the sample, which never leaves this phone.
 */
type Saved = { key: string; rider: Rider | null; orders: Order[]; dirty: boolean; kept: boolean };
const KEY = "ridesafe-v2"; const OLD = "ridesafe-v1";
const EMPTY: Saved = { key: "", rider: null, orders: [], dirty: false, kept: false };
function read(): Saved { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return EMPTY; } }
function write(s: Saved) {
  const put = (x: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(x)); return true; } catch { return false; } };
  if (!put(s) && s.rider && !s.dirty) put({ ...s, rider: { ...s.rider, photo: undefined } });
}
/** Details typed in the first test version, which kept them only in this browser. */
function readOld(): { rider: Rider; orders: Order[] } | null { try { const o = JSON.parse(localStorage.getItem(OLD) || "null"); return o?.rider && o.rider.code !== SAMPLE_CODE ? { rider: o.rider, orders: o.orders || [] } : null; } catch { return null; } }
const forget = (k: string) => { try { localStorage.removeItem(k); } catch {} };
const secret = () => { const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"; let s = ""; while (s.length < 32) for (const x of crypto.getRandomValues(new Uint8Array(48))) if (x < 248 && s.length < 32) s += a[x % 62]; return s; };
type Loaded = { rider: Rider; orders: Order[] } | null;
type NewOrder = { address: string; items: string; total: number };
export type Problem = "" | "offline" | "refused" | "gone";

type Store = {
  ready: boolean; rider: Rider | null; orders: Order[]; sample: boolean; kept: boolean; problem: Problem;
  old: Rider | null; asked: string; link: () => string;
  setRider: (p: Partial<Rider>) => void; start: (r: Rider, o: NewOrder | null) => Promise<void>; moveOld: () => Promise<void>; dropOld: () => void;
  order: (o: NewOrder) => Promise<void>; replaceCode: () => Promise<void>; renew: () => Promise<void>; replaceLink: () => Promise<void>; remove: () => Promise<void>;
  look: () => void; open: (yes: boolean) => void; keep: () => void;
};
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<Saved>(EMPTY); const [ready, setReady] = useState(false); const [problem, setProblem] = useState<Problem>("");
  const [old, setOld] = useState<Rider | null>(null); const [asked, setAsked] = useState(""); const busy = useRef(false);
  const put = useCallback((f: (s: Saved) => Saved) => { const n = f(read()); write(n); setS(n); }, []);

  /** Sends changes one at a time, always the newest details. */
  const push = useCallback(async () => {
    if (busy.current) return; busy.current = true;
    try {
      for (let x = read(); x.key && x.rider && x.dirty; x = read()) {
        const sent = JSON.stringify(x.rider); await rpc("rs_save", { k: x.key, item: x.rider });
        put((n) => (n.key === x.key && JSON.stringify(n.rider) === sent ? { ...n, dirty: false } : n)); setProblem("");
      }
    } catch (e) { const gone = (e as Error).message === "not found"; if (gone) put(() => EMPTY); setProblem(e instanceof Offline ? "offline" : gone ? "gone" : "refused"); }
    finally { busy.current = false; }
  }, [put]);

  const load = useCallback(async () => {
    const x = read(); if (!x.key) return; if (x.dirty) return push();
    try {
      const j = await rpc<Loaded>("rs_load", { k: x.key }); const now = read(); if (now.key !== x.key || now.dirty) return;
      if (!j) { put(() => EMPTY); return setProblem("gone"); } put((n) => ({ ...n, rider: j.rider, orders: j.orders })); setProblem("");
    } catch (e) { setProblem(e instanceof Offline ? "offline" : "refused"); }
  }, [push, put]);

  const use = useCallback(async (key: string) => { setReady(false); put(() => ({ ...EMPTY, key, kept: true })); await load(); setReady(true); }, [load, put]);
  useEffect(() => {
    const link = () => {
      const k = location.hash.match(/^#k=([A-Za-z0-9]{32})$/)?.[1]; if (!k) return false;
      history.replaceState(history.state, "", location.pathname + location.search); // keep the secret out of the address bar
      const x = read(); if (x.key && x.key !== k) { setAsked(k); return false; } if (x.key === k) return false; use(k); return true;
    };
    const x = read(); setS(x); if (!x.key) setOld(readOld()?.rider || null);
    if (!link()) { if (x.key && !x.rider) load().then(() => setReady(true)); else { setReady(true); load(); } }
    const other = (e: StorageEvent) => { if (e.key === KEY) setS(read()); }; const back = () => { if (document.visibilityState === "visible") load(); };
    addEventListener("storage", other); addEventListener("hashchange", link); addEventListener("online", load); document.addEventListener("visibilitychange", back);
    return () => { removeEventListener("storage", other); removeEventListener("hashchange", link); removeEventListener("online", load); document.removeEventListener("visibilitychange", back); };
  }, [load, use]);

  const setRider = useCallback((p: Partial<Rider>) => { put((x) => (x.rider ? { ...x, rider: { ...x.rider, ...p }, dirty: !!x.key } : x)); push(); }, [put, push]);
  /** Runs a change that the database decides, after any waiting edits are saved. */
  const ask = async <T,>(fn: string, more: Record<string, unknown> = {}) => { await push(); const x = read(); if (x.dirty) throw new Offline(); return rpc<T>(fn, { k: x.key, ...more }); };
  const begin = async (r: Rider, o: NewOrder | null, wish: string | null) => {
    const key = secret(); const j = await rpc<NonNullable<Loaded>>("rs_start", { k: key, item: r, first_order: o, wish }); put(() => ({ ...EMPTY, key, rider: j.rider, orders: j.orders })); setProblem(""); forget(OLD); setOld(null);
  };
  const dropOld = () => { forget(OLD); setOld(null); };

  const v: Store = {
    ready, rider: s.rider, orders: s.orders, sample: !!s.rider && !s.key, kept: s.kept, problem, old, asked, link: () => `${location.origin}/app#k=${read().key}`,
    setRider, dropOld, start: (r, o) => begin(r, o, null),
    moveOld: async () => { const o = readOld(); if (!o) return; const f = o.orders[o.orders.length - 1]; await begin(o.rider, f ? { address: f.address, items: f.items, total: f.total } : null, o.rider.code); },
    order: async (o) => {
      if (!s.key) return put((x) => ({ ...x, orders: [{ ...o, id: "RS-" + Date.now().toString().slice(-6), name: x.rider!.name, plate: x.rider!.plate, status: "New", at: today() }, ...x.orders] }));
      const orders = await ask<Order[]>("rs_order", { o }); put((x) => ({ ...x, orders }));
    },
    replaceCode: async () => { const code = s.key ? await ask<string>("rs_new_code") : newCode(); put((x) => (x.rider ? { ...x, rider: { ...x.rider, code, stopped: false } } : x)); },
    renew: async () => { const planEnds = s.key ? await ask<string>("rs_renew") : addYear(s.rider!.planEnds); put((x) => (x.rider ? { ...x, rider: { ...x.rider, planEnds } } : x)); },
    replaceLink: async () => { const n = secret(); await ask("rs_new_key", { n }); put((x) => ({ ...x, key: n, kept: false })); },
    remove: async () => { if (s.key) await rpc("rs_delete", { k: s.key }); put(() => EMPTY); setProblem(""); },
    look: () => put(() => ({ ...EMPTY, rider: structuredClone(SAMPLE) })), keep: () => put((x) => ({ ...x, kept: true })),
    open: (yes) => { const k = asked; setAsked(""); if (yes) use(k); },
  };
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useStore = () => { const c = useContext(Ctx); if (!c) throw new Error("StoreProvider is missing"); return c; };
