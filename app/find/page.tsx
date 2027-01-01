"use client";
import { Phone as PhoneIcon, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, Phone, Row, Top } from "@/components/ui";
import { Bike, Car } from "lucide-react";
export default function Find() {
  const r = useRouter(); const [v, setV] = useState(""); const [err, setErr] = useState("");
  const go = (e: React.FormEvent) => { e.preventDefault(); const c = v.trim().toUpperCase().split("/").pop()!.replace(/[^A-Z0-9]/g, ""); if (!/^[A-HJ-NP-Z2-9]{6}$/.test(c)) return setErr("The code has 6 letters and numbers, printed on the sticker."); r.push("/s/" + c); };
  return <Phone night><Top title="Find a vehicle" back="/" /><main className="body"><div className="stack tight"><h1>Type the sticker code</h1><p className="muted">It is printed at the end of the website link on the sticker.</p></div>
    <form className="stack" onSubmit={go}><Field label="Sticker code" value={v} onChange={(x) => { setV(x); setErr(""); }} placeholder="For example, 7K4P2M" error={err} max={60} /><button className="btn"><Search size={20} aria-hidden /> Open page</button></form>
    <a className="panel sos" href="tel:112"><PhoneIcon aria-hidden /><span><b>Someone hurt? Call 112 now</b><br />You do not need to find the vehicle first.</span></a>
    <section className="stack"><h2>Where is the sticker?</h2><div className="card"><Row icon={Bike} title="Motorcycle or scooter" note="Helmet, tank side or front mudguard" /><Row icon={Car} title="Car" note="Bottom corner of the windscreen" /></div></section></main></Phone>;
}
