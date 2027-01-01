"use client";
import { MessageCircle, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Biker } from "@/components/Gate";
import { Chip, Field } from "@/components/ui";
import type { Order } from "@/lib/data";
import { accessBy, clock } from "@/lib/offers";
import { useShop, useStore } from "@/lib/store";
import { money, rupees, showDate, wa } from "@/lib/util";
const TEXT: Record<Order["status"], [string, "good" | "amber" | "off"]> = { "To pay": ["Waiting for payment", "amber"], Paid: ["Payment confirmed", "good"], Printing: ["Printing", "good"], Posted: ["On the way", "good"], Done: ["Done", "off"], Cancelled: ["Cancelled", "off"] };
function Pay({ o }: { o: Order }) {
  const shop = useShop(); const { payRef } = useStore(); const [ref, setRef] = useState(o.payRef); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [copied, setCopied] = useState(""); const [edit, setEdit] = useState(!o.payRef);
  const late = !!o.refAt && accessBy(o.refAt).getTime() < Date.now(); if (!shop || shop === "failed") return null;
  const save = async () => { if (!/^[A-Za-z0-9]{8,35}$/.test(ref.replace(/\s/g, ""))) return setErr("Type the 12-digit UPI reference from your payment app."); setBusy(true); setErr(""); try { await payRef(o.id, ref); setEdit(false); } catch { setErr("That did not save. Check your internet and try again."); } setBusy(false); };
  const help = shop.whatsapp && <a className="btn quiet" href={wa(shop.whatsapp, `RideSafe order ${o.id}, ${rupees(o.total)}.${o.payRef ? ` I have paid. UPI reference ${o.payRef}.` : " I need help with payment."}`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={20} aria-hidden /> {o.payRef ? "Tell us on WhatsApp" : "Get help on WhatsApp"}</a>;
  if (!o.total) return <div className="stack"><div className="panel good"><p><b>No payment needed.</b><br />{late ? "Please tell us on WhatsApp so we can check it now." : o.refAt ? `We check your order by ${clock(accessBy(o.refAt))}.` : "We are checking your order."}<br />Until then, people who scan see only Call 112.</p></div>{help}</div>;
  if (!edit) return <div className="stack"><div className="panel good"><p><b>{late ? "We are sorry, this is taking longer." : "Thank you. Your access starts within 12 hours."}</b><br />{late ? "Please tell us on WhatsApp so we can check it now." : o.refAt ? `We check the payment by ${clock(accessBy(o.refAt))}.` : "We are checking your payment."} {`UPI reference ${o.payRef}.`}<br />Until then, people who scan see only Call 112.</p></div>{help}<button className="small" style={{ minHeight: 44, textDecoration: "underline" }} onClick={() => setEdit(true)}>Change the reference</button></div>;
  if (!shop.upi) return <div className="stack"><p>We will contact you about payment.</p>{help}</div>;
  return <div className="stack wide"><div className="stack tight"><h2>{`1. Pay ${rupees(o.total)}`}</h2><p className="muted">{`Copy our UPI ID and pay in any UPI app. Check that the name shows as ${shop.payee}.`}</p></div>
    <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(shop.upi); setCopied("Copied. Open your UPI app and paste it."); } catch { setCopied(shop.upi); } }}>{`Copy UPI ID: ${shop.upi}`}</button>{copied && <p role="status" className="small center">{copied}</p>}
    <div className="stack"><h2>2. Tell us you paid</h2><Field label="UPI reference (UTR) from your payment app" value={ref} onChange={(v) => { setRef(v); setErr(""); }} error={err} max={40} inputMode="text" autoComplete="off" /><button className="btn" disabled={busy} onClick={save}>{busy ? "Saving..." : "I have paid"}</button></div>{help}</div>;
}
export default function Page() {
  const { orders, refresh } = useStore(); const [fresh, setFresh] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { setFresh(new URLSearchParams(location.search).has("new")); }, []);
  // While a payment is being checked, look again by itself so the message goes as soon as it is accepted.
  const waiting = orders.some((o) => o.status === "To pay" && o.payRef); const look = useRef(refresh); useEffect(() => { look.current = refresh; });
  useEffect(() => { if (!waiting) return; const go = () => { if (document.visibilityState === "visible") look.current().catch(() => {}); }; const i = setInterval(go, 20000); document.addEventListener("visibilitychange", go); return () => { clearInterval(i); document.removeEventListener("visibilitychange", go); }; }, [waiting]);
  const again = async () => { setBusy(true); try { await refresh(); } catch { /* the saved copy stays on screen */ } setBusy(false); };
  return <Biker title="My orders" back="/owner" end={<button className="iconbtn" aria-label="Refresh" disabled={busy} onClick={again}><RefreshCw size={22} aria-hidden /></button>}>{() => <>
    {fresh && <div className="panel good"><p><b>Your details are saved.</b><br />Your page turns on within 12 hours after we confirm your order.</p></div>}
    {!orders.length && <div className="stack"><p className="muted">No orders yet.</p><Link className="btn" href="/owner/shop">Order stickers</Link></div>}
    {orders.map((o) => <section className="card pad stack" key={o.id}><div className="split"><Chip tone={TEXT[o.status][1]}>{o.status === "To pay" && o.payRef ? (o.total ? "Checking payment" : "Checking your order") : TEXT[o.status][0]}</Chip><span className="title">{money(o.total)}</span></div><div><p className="strong">{o.items}</p><p className="small muted">{o.id}, {showDate(o.at)}</p>{!!o.discount && <p className="small" style={{ color: "var(--good-text)" }}>{`${o.offer}: you saved ${rupees(o.discount)}`}</p>}{o.address && o.kind !== "renew" && <p className="small muted">{`To: ${o.address}`}</p>}{o.tracking && <p className="small">{`Courier: ${o.tracking}`}</p>}</div>{o.status === "To pay" && <Pay key={o.payRef} o={o} />}</section>)}</>}</Biker>;
}
