"use client";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Rider } from "@/lib/data";
import { useStore } from "@/lib/store";
import { Field, Nav, Phone, Top } from "./ui";
/** Biker screens. Shows the sign-up choice when this phone has no rider saved. */
export function Biker({ title, back, nav, end, children }: { title: string; back?: string; nav?: boolean; end?: React.ReactNode; children: (r: Rider, set: (p: Partial<Rider>) => void) => React.ReactNode }) {
  const { ready, rider, setRider, openSample, openKey, full, sample, online, saving, key, sync } = useStore(); const [k, setK] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [show, setShow] = useState(false);
  const open = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(""); try { if (!(await openKey(k.trim()))) setErr("No account has this key. Check that you pasted all of it."); } catch { setErr("No connection. Check your internet and try again."); } setBusy(false); };
  if (!ready) return <Phone night><div className="body center muted" role="status">Opening...</div></Phone>;
  if (!rider) return <Phone night><Top title="RideSafe" back="/" /><main className="body"><div className="stack tight"><ShieldCheck size={40} color="var(--act)" aria-hidden /><h1>No account on this phone</h1><p className="muted">Set up your sticker, or open an account you made on another phone.</p></div><div className="stack"><Link className="btn" href="/start">Set up my sticker</Link>{!show && <button className="btn quiet" onClick={() => setShow(true)}>I have a private key</button>}<button className="btn quiet" onClick={openSample}>Look around with a sample</button></div>{show && <form className="stack" onSubmit={open}><Field label="Private key" value={k} onChange={(v) => { setK(v); setErr(""); }} error={err} max={60} autoComplete="off" /><button className="btn" disabled={busy || !k.trim()}>{busy ? "Opening..." : "Open my account"}</button></form>}</main></Phone>;
  return <Phone theme={rider.theme} night>{sample && <div className="banner">Sample account. Changes are not saved online.</div>}{full && <div className="panel sos" role="alert">This phone&apos;s storage is full, so your last change was not saved here. Try a smaller photo.</div>}
    <Top title={title} back={back} end={end} /><main className="body">{!sample && !online && !saving && <div className="panel amber" role="status" style={{ flexDirection: "column" }}><p><b>{key ? "Your last change is not saved online." : "Saved on this phone only."}</b><br />{key ? "Strangers still see the older details." : "Your sticker will not open on other phones until you save online."}</p><button className="btn mini" onClick={sync}>{key ? "Try again" : "Save online"}</button></div>}{children(rider, setRider)}</main>{nav && <Nav />}</Phone>;
}
