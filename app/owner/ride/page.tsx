"use client";
import { Send } from "lucide-react";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { Choice, Field } from "@/components/ui";
import type { Rider } from "@/lib/data";
import { today, wa } from "@/lib/util";
function Inner({ r }: { r: Rider }) {
  const [i, setI] = useState(0); const [to, setTo] = useState(""); const [d, setD] = useState(today()); const [t, setT] = useState(""); const c = r.contacts[i] || r.contacts[0];
  const when = d && t ? new Date(`${d}T${t}`) : null; const past = !!when && when.getTime() < Date.now(); const ok = to.trim() && when && !past;
  const at = when ? `${when.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} on ${when.toLocaleDateString("en-GB", { weekday: "long" })}, ${when.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : "";
  const text = `I am riding to ${to.trim()} on ${r.plate}. I should be there by ${at}. Call me if you have not heard from me by then.`;
  return <><div className="stack tight"><h1>Tell family before you ride</h1><p className="muted">We write the message. You send it on WhatsApp.</p></div><div className="stack wide"><Field label="Where are you going?" value={to} onChange={setTo} placeholder="Ooty" /><section className="stack"><h2>When will you get there?</h2><div className="fields"><Field label="Arrival date" type="date" value={d} onChange={setD} /><Field label="Arrival time" type="time" value={t} onChange={setT} error={past ? "This time has passed. Choose a later date or time." : undefined} /></div></section></div><div className="stack" role="radiogroup" aria-label="Who to tell"><h2>Who to tell</h2>{r.contacts.map((x, k) => <Choice key={k} on={k === i} title={x.name} note={x.relation} onClick={() => setI(k)} />)}</div>
    {ok && <div className="panel act"><p>{text}</p></div>}<div className="foot"><a className="btn" href={ok ? wa(c.mobile, text) : undefined} aria-disabled={!ok} style={ok ? {} : { opacity: 0.5 }} target="_blank" rel="noopener noreferrer"><Send size={20} aria-hidden /> Open WhatsApp</a><p className="small muted center">RideSafe does not track you or check that you arrived.</p></div></>;
}
export default function Page() { return <Biker title="Ride message" back="/owner">{(r) => <Inner r={r} />}</Biker>; }
