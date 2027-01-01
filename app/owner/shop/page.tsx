"use client";
import { Minus, Package, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { useOffer } from "@/components/useOffer";
import { Field, Row } from "@/components/ui";
import { SIZES, type Rider } from "@/lib/data";
import { useShop, useStore } from "@/lib/store";
import { rupees } from "@/lib/util";
const ITEMS = [["helmet", "Helmet sticker", SIZES.helmet], ["bike", "Bike sticker", SIZES.bike], ["car", "Car sticker", SIZES.car], ["small", "Set of 5 small", SIZES.small + " each"]] as const;
function Inner({ r, set }: { r: Rider; set: (p: Partial<Rider>) => void }) {
  const { orders, order: send, sample } = useStore(); const shop = useShop(); const go = useRouter(); const [busy, setBusy] = useState(false); const [fail, setFail] = useState(""); const [n, setN] = useState<Record<string, number>>({}); const [a, setA] = useState(r.address); const [err, setErr] = useState("");
  const open = shop && shop !== "failed" ? shop : null; const full = !open ? 0 : !r.planEnds ? open.prices.plan : ITEMS.reduce((t, [k]) => t + (n[k] || 0) * open.prices[k], 0); const offer = useOffer(open, r.planEnds ? "stickers" : "plan", full);
  const list = orders.length > 0 && <div className="card"><Row icon={Package} title="My orders" note={`${orders.length} order${orders.length > 1 ? "s" : ""}`} href="/owner/orders" /></div>;
  if (!shop) return <p className="muted center" role="status">Opening...</p>;
  if (shop === "failed") return <p className="panel sos" role="alert">Prices did not load. Check your internet and open this page again.</p>;
  if (!shop.open) return <><div className="stack tight"><h1>Orders open soon</h1><p className="muted">Your page is ready. Come back to order your stickers.</p></div>{list}</>;
  const first = !r.planEnds; const total = offer.total;
  const order = async () => { if (a.trim().length < 8) return setErr("Type your full delivery address with the PIN code."); setBusy(true); setFail(""); try { if (a !== r.address) set({ address: a }); await send(first ? "plan" : "stickers", first ? {} : n, a, offer.code); go.push("/owner/orders"); } catch (x) { setFail(String(x).includes("closed") ? "Orders are closed right now." : "Your order was not saved. Check your internet and try again."); setBusy(false); } };
  return <>{first ? <div className="card"><Row title="First year" note={r.kind === "car" ? "2 car stickers and every feature" : "1 helmet and 1 bike sticker, and every feature"} end={<span className="strong">{rupees(shop.prices.plan)}</span>} /></div> : <div className="card">{ITEMS.map(([k, l, s]) => <div className="row" key={k}><span className="t"><span className="strong">{l}</span><span className="small muted">{s}, {rupees(shop.prices[k])}</span></span><button className="iconbtn" style={{ margin: 0 }} aria-label={"Less " + l} disabled={!n[k]} onClick={() => setN({ ...n, [k]: (n[k] || 0) - 1 })}><Minus size={20} /></button><span className="strong" aria-live="polite">{n[k] || 0}</span><button className="iconbtn" style={{ margin: 0 }} aria-label={"More " + l} onClick={() => setN({ ...n, [k]: Math.min(50, (n[k] || 0) + 1) })}><Plus size={20} /></button></div>)}</div>}
    {offer.box}<Field label="Delivery address with PIN code" value={a} onChange={(v) => { setA(v); setErr(""); }} error={err} area max={300} />{fail && <p className="panel sos" role="alert">{fail}</p>}<div className="stack"><button className="btn" disabled={!total || busy || sample} onClick={order}>{sample ? "Not available in the sample" : busy ? "Saving..." : total ? `Continue to pay ${rupees(total)}` : "Choose a sticker"}</button><p className="small muted center">Delivery is free.</p></div>{list}</>;
}
export default function Page() { return <Biker title="Order stickers" back="/owner">{(r, set) => <Inner r={r} set={set} />}</Biker>; }
