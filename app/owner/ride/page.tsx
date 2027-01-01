"use client";
import { Send } from "lucide-react";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { Choice, Field } from "@/components/ui";
import type { Rider } from "@/lib/data";
import { wa } from "@/lib/util";
function Inner({ r }: { r: Rider }) {
  const [i, setI] = useState(0); const [to, setTo] = useState(""); const [t, setT] = useState(""); const c = r.contacts[i] || r.contacts[0];
  const at = t ? new Date("2000-01-01T" + t).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : ""; const ok = to.trim() && t;
  const text = `I am riding to ${to.trim()} on ${r.plate}. I should be there by ${at}. Call me if you have not heard from me by then.`;
  return <><div className="stack tight"><h1>Tell family before you ride</h1><p className="muted">We write the message. You send it on WhatsApp.</p></div><div className="stack wide"><Field label="Where are you going?" value={to} onChange={setTo} placeholder="Ooty" /><Field label="When will you get there?" type="time" value={t} onChange={setT} /></div><div className="stack" role="radiogroup" aria-label="Who to tell"><h2>Who to tell</h2>{r.contacts.map((x, k) => <Choice key={k} on={k === i} title={x.name} note={x.relation} onClick={() => setI(k)} />)}</div>
    {ok && <div className="panel act"><p>{text}</p></div>}<div className="foot"><a className="btn" href={ok ? wa(c.mobile, text) : undefined} aria-disabled={!ok} style={ok ? {} : { opacity: 0.5 }} target="_blank" rel="noopener noreferrer"><Send size={20} aria-hidden /> Open WhatsApp</a><p className="small muted center">RideSafe does not track you or check that you arrived.</p></div></>;
}
export default function Page() { return <Biker title="Ride message" back="/owner">{(r) => <Inner r={r} />}</Biker>; }
