"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Order, Request, Rider } from "./data";

/**
 * ALL saved data goes through this file. Today it lives in this browser only.
 * To move to a database later, replace read() and write() and keep the rest.
 */
export type State = { rider: Rider | null; orders: Order[]; requests: Request[] };
const KEY = "ridesafe-v1";
const EMPTY: State = { rider: null, orders: [], requests: [] };
function read(): State { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return EMPTY; } }
function write(s: State) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }

type Store = State & { ready: boolean; full: boolean; set: (f: (s: State) => State) => void; setRider: (p: Partial<Rider>) => void; clear: () => void };
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(EMPTY); const [ready, setReady] = useState(false); const [full, setFull] = useState(false);
  useEffect(() => { setS(read()); setReady(true); const f = (e: StorageEvent) => { if (e.key === KEY) setS(read()); }; addEventListener("storage", f); return () => removeEventListener("storage", f); }, []);
  const set = useCallback((f: (s: State) => State) => { const n = f(read()); setFull(!write(n)); setS(n); }, []);
  const setRider = useCallback((p: Partial<Rider>) => set((x) => (x.rider ? { ...x, rider: { ...x.rider, ...p } } : x)), [set]);
  const clear = useCallback(() => { try { localStorage.removeItem(KEY); } catch {} setS(EMPTY); }, []);
  return <Ctx.Provider value={{ ...s, ready, full, set, setRider, clear }}>{children}</Ctx.Provider>;
}
export const useStore = () => { const c = useContext(Ctx); if (!c) throw new Error("StoreProvider is missing"); return c; };
