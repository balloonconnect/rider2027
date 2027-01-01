"use client";
import { CalendarPlus, Check, Minus, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { useOffer } from "@/components/useOffer";
import PlanPick from "@/components/PlanPick";
import { Chip, Field, Row } from "@/components/ui";
import { EXTRA } from "@/components/Vehicles";
import { FEATURES, planOver, SIZES, type Rider } from "@/lib/data";
import { useShop, useStore } from "@/lib/store";
import { stickersIn } from "@/lib/offers";
import { calendarFile, daysTo, money, rupees, showDate, wa } from "@/lib/util";
const ADD = [["helmet", "Helmet sticker", SIZES.helmet], ["bike", "Bike sticker", SIZES.bike], ["car", "Car sticker", SIZES.car], ["small", "Set of 5 small", SIZES.small + " each"]] as const;
function Inner({ r: rr, set }: { r: Rider; set: (p: Partial<Rider>) => void }) {
  const { order, orders, sample } = useStore(); const shop = useShop(); const go = useRouter(); const [n, setN] = useState<Record<string, number>>({}); const [a, setA] = useState(rr.address); const [err, setErr] = useState(""); const [fail, setFail] = useState(""); const [busy, setBusy] = useState(false);
  const r = { ...rr, planEnds: rr.mainEnds ?? rr.planEnds, planOff: rr.mainOff && !rr.mainPending }; const extraCars = (r.vehicles || []).filter((v) => !v.main && (r.planEnds ? !v.pending : v.pending)); const never = !r.planEnds; const over = planOver(r); const k = never ? 0 : daysTo(r.planEnds); const S = shop && shop !== "failed" ? shop : null; const waiting = orders.find((o) => ["plan", "renew"].includes(o.kind) && o.status === "To pay");
  const extra = ADD.reduce((t, [x]) => t + (n[x] || 0), 0);  const [again, setAgain] = useState(false); const [pid, setPid] = useState(rr.planId || ""); const P = S ? S.plans.find((p) => p.id === pid) || S.plans.find((p) => p.best) || S.plans[0] : null; const total = S && P ? (never ? P.price : P.renew + ADD.reduce((t, [x]) => t + (n[x] || 0) * S.prices[x], 0)) : 0;
  const stick = never && !!P && !!(stickersIn(P, r.kind) || extraCars.length); const post = stick || extra > 0; const offer = useOffer(S, never ? "plan" : "renew", total); const each = S?.prices.vehicle ?? EXTRA; const cars = extraCars.length * each; const buy = async () => {
    if (post && a.trim().length < 8) return setErr("Type your full delivery address with the PIN code."); setBusy(true); setFail("");
    try { if (post && a !== r.address) set({ address: a }); await order(never ? "plan" : "renew", never ? {} : n, post ? a : "", offer.code, P?.id); go.push("/owner/orders"); } catch (x) { setFail(String(x).includes("closed") ? "Orders are closed right now." : "Your order was not saved. Check your internet and try again."); setBusy(false); }
  };
  return <><section className="dark stack"><div><Chip tone={over ? "sos" : never || k <= 30 ? "amber" : "good"}>{r.planOff ? "Not active" : over ? "Ended" : never ? "Not started" : k <= 30 ? `${k} day${k === 1 ? "" : "s"} left` : "Active"}</Chip></div><h1>{r.planOff ? "Your plan is not active" : over ? "Your plan is over" : never ? "Choose your package" : `Active until ${showDate(r.planEnds)}`}</h1>{over && <p style={{ color: "var(--on-dark-muted)" }}>{!never && k < 0 ? `It ended on ${showDate(r.planEnds)}. ` : ""}Buy a package to turn everything on again.</p>}</section>
    {over && <section className="stack"><div className="card"><Row icon={Check} tone="var(--good-text)" title="Still working" note="Call 112, family contacts and medical details" /><Row icon={X} tone="var(--sos-text)" title="Turned off now" note="Your documents, police access, owner messages, mobile number, social links and health insurance" /></div></section>}
    {waiting && !(again && !waiting.payRef) ? <section className="card pad stack"><h2>{waiting.payRef ? (waiting.total ? "We are checking your payment" : "We are checking your order") : "Your payment is waiting"}</h2><p className="muted">{waiting.items}, {money(waiting.total)}</p><Link className="btn" href="/owner/orders">{waiting.payRef ? "See my order" : "Finish your payment"}</Link>{!waiting.payRef && <button className="btn quiet" onClick={() => setAgain(true)}>Choose another plan</button>}</section>
      : !S ? <p className="muted" role="status">{shop === "failed" ? "Prices did not load. Check your internet and open this page again." : "Opening..."}</p>
      : !S.open ? <div className="panel amber" style={{ flexDirection: "column" }}><p><b>Packages are not on sale right now.</b></p>{S.whatsapp && <a className="btn mini" href={wa(S.whatsapp, `I want to buy a RideSafe package for ${r.plate}.`)} target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>}</div>
      : <section className="stack wide"><h2>{never ? "Choose a plan" : "Choose a plan to renew"}</h2><p className="muted">{!never && k > 0 && !r.planOff ? `Every plan has every feature. The new time is added after ${showDate(r.planEnds)}.` : "Every plan has every feature."}</p><PlanPick shop={S} kind={r.kind} renew={!never} value={P?.id || ""} onChange={setPid} />
        {!never && <div className="stack"><h2>Add new stickers (optional)</h2><div className="card">{ADD.map(([x, l, s]) => <div className="row" key={x}><span className="t"><span className="strong">{l}</span><span className="small muted">{s}, {rupees(S.prices[x])}</span></span><button type="button" className="iconbtn" style={{ margin: 0 }} aria-label={"Less " + l} disabled={!n[x]} onClick={() => setN({ ...n, [x]: (n[x] || 0) - 1 })}><Minus size={20} /></button><span className="strong" aria-live="polite">{n[x] || 0}</span><button type="button" className="iconbtn" style={{ margin: 0 }} aria-label={"More " + l} onClick={() => setN({ ...n, [x]: Math.min(50, (n[x] || 0) + 1) })}><Plus size={20} /></button></div>)}</div></div>}
        {extraCars.length > 0 && <div className="card">{extraCars.map((v) => <Row key={v.id} title={`Extra vehicle ${v.plate}`} note={v.vehicle} end={<span className="strong">{rupees(each)}</span>} />)}</div>}
        {never && !sample && <Link className="textbtn" href="/owner/vehicles?add=1"><Plus size={18} aria-hidden /> {`Add another vehicle, ${rupees(each)}`}</Link>}
        {offer.box}{post && <Field label="Delivery address with PIN code" value={a} onChange={(v) => { setA(v); setErr(""); }} error={err} area max={300} />}{fail && <p className="panel sos" role="alert">{fail}</p>}
        <div className="stack"><button className="btn" disabled={busy || sample} onClick={buy}>{sample ? "Not available in the sample" : busy ? "Saving..." : offer.total + cars ? `Buy for ${rupees(offer.total + cars)}` : "Start the free plan"}</button><p className="small muted">{offer.total + cars ? "Pay by UPI on the next page. Your access starts within 12 hours of payment. It never renews by itself." : "No payment needed. We check and turn it on within 12 hours."}</p></div></section>}
    {!never && !over && <button className="btn quiet" onClick={() => calendarFile("Renew RideSafe plan", r.planEnds, "")}><CalendarPlus size={20} aria-hidden /> Add the end date to my calendar</button>}
    <section className="stack"><h2>Included</h2><div className="card">{FEATURES.map(([x, y]) => <Row key={x} icon={Check} title={x} note={y} />)}</div></section></>;
}
export default function Page() { return <Biker title="My package" cols back="/owner">{(r, set) => <Inner r={r} set={set} />}</Biker>; }
