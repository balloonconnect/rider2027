"use client";
import { BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { pushState, subscribe } from "@/lib/guard";
/** Turns on alerts for this phone. */
export default function AlertSwitch({ save, done }: { save: (s: PushSubscriptionJSON) => Promise<unknown>; done?: () => void }) {
  const [s, setS] = useState<ReturnType<typeof pushState> | "">(""); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); useEffect(() => setS(pushState()), []);
  const go = async () => { setBusy(true); setErr(""); try { const x = await subscribe(); if (!x) setErr("Alerts were not allowed. Tap again and choose Allow."); else { await save(x); setOk(true); done?.(); } } catch { setErr("Alerts could not be turned on. Check your internet and try again."); } setS(pushState()); setBusy(false); };
  if (!s) return null;
  return <div className="stack">{ok ? <p className="panel good" role="status"><b>Alerts are on for this phone.</b></p> : s === "iphone" ? <p className="panel amber">On an iPhone, tap Share, then “Add to Home Screen”. Open RideSafe from there and turn alerts on.</p> : s === "none" ? <p className="panel amber">This browser cannot show alerts. Use Chrome on your phone.</p> : s === "denied" ? <p className="panel amber">Alerts are blocked. Allow notifications for this site in your browser settings, then come back.</p> : <button className="btn" disabled={busy} onClick={go}><BellRing size={20} aria-hidden /> {busy ? "Turning on..." : "Turn on alerts on this phone"}</button>}{err && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>{err}</p>}</div>;
}
