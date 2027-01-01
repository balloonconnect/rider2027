"use client";
import { CalendarPlus, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { Chip, Row } from "@/components/ui";
import { FEATURES } from "@/lib/data";
import { useShop, useStore } from "@/lib/store";
import { calendarFile, daysTo, rupees, showDate } from "@/lib/util";
export default function Page() {
  const { order, orders, sample } = useStore(); const shop = useShop(); const go = useRouter(); const [busy, setBusy] = useState(false); const [fail, setFail] = useState(false);
  const selling = !!shop && shop !== "failed" && shop.open; const waiting = orders.some((o) => o.kind !== "stickers" && o.status === "To pay");
  const renew = async () => { setBusy(true); setFail(false); try { await order("renew", {}, ""); go.push("/owner/orders"); } catch { setFail(true); setBusy(false); } };
  return <Biker title="My plan" cols back="/owner/account">{(r) => { const none = !r.planEnds; const k = none ? -1 : daysTo(r.planEnds); return <>
    <section className="dark stack"><div><Chip tone={none ? "amber" : k < 0 ? "sos" : k <= 30 ? "amber" : "good"}>{none ? "Not started" : k < 0 ? "Ended" : k <= 30 ? `${k} day${k === 1 ? "" : "s"} left` : "Active"}</Chip></div><h1>{none ? "No plan yet" : `${k < 0 ? "Ended" : "Until"} ${showDate(r.planEnds)}`}</h1>{selling && <p style={{ color: "var(--on-dark-muted)" }}>{none ? `${rupees(shop.prices.plan)} for the first year, with 2 stickers.` : `${rupees(shop.prices.renew)} for one more year.`}</p>}</section>
    {!sample && <div className="stack">{waiting ? <button className="btn" onClick={() => go.push("/owner/orders")}>Finish your payment</button> : !selling ? <p className="muted center">Orders are not open yet.</p> : none ? <button className="btn" onClick={() => go.push("/owner/shop")}>Start my plan</button> : <button className="btn" disabled={busy} onClick={renew}>{busy ? "Saving..." : "Renew for a year"}</button>}
      {fail && <p className="panel sos" role="alert">That did not save. Check your internet and try again.</p>}{!none && <button className="btn quiet" onClick={() => calendarFile("Renew RideSafe plan", r.planEnds, "")}><CalendarPlus size={20} aria-hidden /> Add to my calendar</button>}</div>}
    <div className="panel good"><p><b>Always works, even after your plan ends</b><br />Call 112, family contacts and medical details. Messages, contact links, documents and insurance details stop when a plan ends.</p></div><section className="stack"><h2>Included</h2><div className="card">{FEATURES.map(([a, b]) => <Row key={a} icon={Check} title={a} note={b} />)}</div></section></>; }}</Biker>;
}
