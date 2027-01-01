"use client";
import { Phone, Top } from "./ui";
import { useShop } from "@/lib/store";
import { showMobile } from "@/lib/util";
export default function Legal({ title, parts }: { title: string; parts: [string, string[]][] }) {
  const s = useShop(); const ok = s && s !== "failed" ? s : null; const c = ok && [ok.whatsapp && `WhatsApp ${showMobile(ok.whatsapp)}`, ok.email].filter(Boolean).join(" or ");
  return <Phone><Top title={title} back="/" /><main className="body"><h1>{title}</h1><p className="small muted">Last updated 1 January 2027</p>
    {parts.map(([h, ps]) => <section className="stack" key={h}><h2>{h}</h2>{ps.map((p) => <p key={p}>{p}</p>)}</section>)}
    <section className="stack"><h2>Contact us</h2><p>{`${ok?.business || "RideSafe"}. ${c ? `Reach us on ${c}.` : "Contact details are being added."}`}</p></section></main></Phone>;
}
