"use client";
import { useState } from "react";
import { saveSettings } from "@/lib/admin";
import type { Shop } from "@/lib/data";
import { mobile10, notSaved } from "@/lib/util";
import { Field, Row, Toggle } from "./ui";
const ERR: Record<string, string> = { bad_price: "Every price needs a whole number.", bad_upi: "Check the UPI ID. It looks like name@bank.", bad_whatsapp: "Check the WhatsApp number. It needs 10 digits.", need_details: "To open orders, fill in the business name, UPI ID, name on the UPI account and WhatsApp number." };
const P: [keyof Shop["prices"], string][] = [["plan", "First year, with 2 stickers"], ["renew", "Each year after"], ["helmet", "Extra helmet sticker"], ["bike", "Extra bike sticker"], ["car", "Extra car sticker"], ["small", "Set of 5 small"]];
export default function ShopSettings({ shop, reload }: { shop: Shop; reload: () => Promise<void> }) {
  const [s, setS] = useState(shop); const [p, setP] = useState<Record<string, string>>(Object.fromEntries(Object.entries(shop.prices).map(([k, v]) => [k, String(v)]))); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (x: Partial<Shop>) => { setS({ ...s, ...x }); setMsg(""); setErr(""); };
  const save = async (open = s.open) => {
    setBusy(true); setMsg(""); setErr("");
    try { const d = await saveSettings({ ...s, open, upi: s.upi.trim(), whatsapp: mobile10(s.whatsapp) || s.whatsapp.trim(), prices: p as unknown as Shop["prices"] }); setS(d); setMsg(d.open ? "Saved. Orders are open." : "Saved. Orders are closed."); await reload(); }
    catch (e) { const k = Object.keys(ERR).find((x) => String(e).includes(x)); setErr(k ? ERR[k] : notSaved(e)); }
    setBusy(false);
  };
  return <div className="stack" style={{ gap: 24, maxWidth: 560 }}>
    <div className="card"><Row title={s.open ? "Orders are open" : "Orders are closed"} note={s.open ? "People can order and pay" : "People can set up a page, but not order"} end={<Toggle on={s.open} label="Orders open" onChange={(v) => !busy && save(v)} />} /></div>
    <div className="card"><Row title="New accounts work before payment" note={s.trial === false ? "Off. They start as Not active until you activate them or they pay" : "On. Every feature works until you turn a plan off"} end={<Toggle on={s.trial !== false} label="New accounts work before payment" onChange={(trial) => set({ trial })} />} /><Row title="Show family call buttons after the contact form" note={s.reveal === false ? "Off. The helper never gets a number, so the family is told only by phone alerts" : "On. The helper can call the family after giving name, mobile and reason"} end={<Toggle on={s.reveal !== false} label="Show family call buttons after the contact form" onChange={(reveal) => set({ reveal })} />} /></div>
    {s.reveal === false && <div className="panel amber"><p><b>Check this first:</b> families without alerts turned on cannot be reached by a helper.</p></div>}
    <section className="stack"><div><h2>Keep contact requests for</h2><p className="small muted">Then they are deleted. IP address and session are erased after 30 days.</p></div><div className="picks">{[30, 90, 180].map((d) => <button type="button" key={d} className="pick" aria-pressed={(s.keepDays || 90) === d} onClick={() => set({ keepDays: d })}>{d} days</button>)}</div></section>
    {err && <p className="panel sos" role="alert">{err}</p>}{msg && <p className="panel good" role="status">{msg}</p>}
    <section className="stack wide"><div><h2>Payment</h2><p className="small muted">Money goes straight to this UPI ID. Check each payment yourself before you mark an order Paid.</p></div><Field label="UPI ID" value={s.upi} onChange={(upi) => set({ upi })} placeholder="name@bank" autoComplete="off" /><Field label="Name on the UPI account" value={s.payee} onChange={(payee) => set({ payee })} max={60} /></section>
    <section className="stack wide"><div><h2>Contact</h2><p className="small muted">Shown to customers, and on the privacy and terms pages.</p></div><Field label="Business name" value={s.business} onChange={(business) => set({ business })} max={60} /><Field label="WhatsApp number" value={s.whatsapp} onChange={(whatsapp) => set({ whatsapp })} inputMode="tel" max={16} /><Field label="Email (optional)" value={s.email} onChange={(email) => set({ email })} inputMode="email" max={80} /></section>
    <section className="stack wide"><div><h2>Landing page offer</h2><p className="small muted">A line across the top of your website. Leave it blank to hide it.</p></div><Field label="Offer text" value={s.promo || ""} onChange={(promo) => set({ promo })} max={120} placeholder="Launch week: free delivery across Tamil Nadu" /></section>
    <section className="stack wide"><div><h2>Prices in rupees</h2><p className="small muted">New prices apply to new orders only.</p></div>{P.map(([k, l]) => <Field key={k} label={l} value={p[k]} onChange={(v) => { setP({ ...p, [k]: v.replace(/\D/g, "") }); setMsg(""); setErr(""); }} inputMode="numeric" max={5} />)}</section>
    <button className="btn" disabled={busy} onClick={() => save()}>{busy ? "Saving..." : "Save"}</button></div>;
}
