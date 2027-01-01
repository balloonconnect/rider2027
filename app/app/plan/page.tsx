"use client";
import { Check, CalendarPlus } from "lucide-react";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { Chip, Row } from "@/components/ui";
import { FEATURES, PRICES } from "@/lib/data";
import { useStore } from "@/lib/store";
import { calendarFile, daysTo, showDate } from "@/lib/util";
export default function Page() {
  const { renew, sample } = useStore(); const [m, setM] = useState(""); const go = async () => { setM("Renewing..."); try { await renew(); setM("Renewed."); } catch { setM("Could not renew. Check your internet and try again."); } };
  return <Biker title="My plan" back="/app/account">{(r) => { const k = daysTo(r.planEnds); return <><section className="dark stack"><div><Chip tone={k < 0 ? "sos" : k <= 30 ? "amber" : "good"}>{k < 0 ? "Ended" : k <= 30 ? `${k} days left` : "Active"}</Chip></div><h1>{k < 0 ? "Ended" : "Until"} {showDate(r.planEnds)}</h1><p style={{ color: "var(--on-dark-muted)" }}>Then ₹{PRICES.renew.me} a year for 2 stickers. Sample price.</p></section>
    <div className="stack">{!sample && <button className="btn" disabled={m === "Renewing..."} onClick={go}>Renew for a year (test)</button>}{m && <p role="status" className="small center">{m}</p>}<button className="btn quiet" onClick={() => calendarFile("Renew RideSafe plan", r.planEnds, "")}><CalendarPlus size={20} aria-hidden /> Add to my calendar</button><p className="small muted center">No payment is taken in this test version.</p></div>
    <div className="panel good"><p><b>If your plan ends</b><br />Call 112, family contacts and medical details keep working. Messages, contact links and insurance details stop until you renew.</p></div><section className="stack"><h2>Included</h2><div className="card">{FEATURES.map(([a, b]) => <Row key={a} icon={Check} title={a} note={b} />)}</div></section></>; }}</Biker>;
}
