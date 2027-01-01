"use client";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { Field, Row } from "@/components/ui";
import { PRICES, SIZES, type Rider } from "@/lib/data";
import { useStore } from "@/lib/store";
import { rupees, showDate } from "@/lib/util";
const ITEMS = [["helmet", "Helmet sticker", SIZES.helmet], ["bike", "Bike sticker", SIZES.bike], ["car", "Car sticker", SIZES.car], ["small", "Set of 5 small", SIZES.small + " each"]] as const;
function Inner({ r, set }: { r: Rider; set: (p: Partial<Rider>) => void }) {
  const { orders, order: send, sample } = useStore(); const [busy, setBusy] = useState(false); const [fail, setFail] = useState(false); const [n, setN] = useState<Record<string, number>>({}); const [a, setA] = useState(r.address); const [err, setErr] = useState(""); const [ok, setOk] = useState(false);
  const total = ITEMS.reduce((t, [k]) => t + (n[k] || 0) * PRICES[k], 0);
  const order = async () => { if (!a.trim()) return setErr("Type the delivery address."); setBusy(true); setFail(false); try { if (a !== r.address) set({ address: a }); await send(ITEMS.filter(([k]) => n[k]).map(([k, l]) => `${n[k]} × ${l}`).join(", "), total, a); setN({}); setOk(true); } catch { setFail(true); } setBusy(false); };
  return <>{ok && <div className="panel good" role="status"><p><b>Test order saved.</b> No payment was taken and nothing will be posted.</p></div>}<div className="card">{ITEMS.map(([k, l, s]) => <div className="row" key={k}><span className="t"><span className="strong">{l}</span><span className="small muted">{s}, {rupees(PRICES[k])}</span></span><button className="iconbtn" style={{ margin: 0 }} aria-label={"Less " + l} disabled={!n[k]} onClick={() => setN({ ...n, [k]: (n[k] || 0) - 1 })}><Minus size={20} /></button><span className="strong" aria-live="polite">{n[k] || 0}</span><button className="iconbtn" style={{ margin: 0 }} aria-label={"More " + l} onClick={() => { setOk(false); setN({ ...n, [k]: Math.min(50, (n[k] || 0) + 1) }); }}><Plus size={20} /></button></div>)}</div>
    <Field label="Delivery address" value={a} onChange={(v) => { setA(v); setErr(""); }} error={err} area max={200} />{fail && <p className="panel sos" role="alert">Your order was not saved. Check your internet and try again.</p>}<div className="stack"><button className="btn" disabled={!total || busy || sample} onClick={order}>{sample ? "Not available in the sample" : busy ? "Saving..." : total ? `Place test order, ${rupees(total)}` : "Choose a sticker"}</button><p className="small muted center">Sample prices. Delivery is free.</p></div>
    {orders.length > 0 && <section className="stack"><h2>Your orders</h2><div className="card">{orders.map((o) => <Row key={o.id} title={o.items} note={`${o.id}, ${showDate(o.at)}, ${o.status}`} end={<span className="strong">{rupees(o.total)}</span>} />)}</div></section>}</>;
}
export default function Page() { return <Biker title="Order stickers" back="/app">{(r, set) => <Inner r={r} set={set} />}</Biker>; }
