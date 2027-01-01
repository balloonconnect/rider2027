"use client";
import { Eye } from "lucide-react";
import Link from "next/link";
import { Biker } from "@/components/Gate";
import { Row, Toggle } from "@/components/ui";
import type { Privacy } from "@/lib/data";
const G: [string, [keyof Privacy, string, string][]][] = [
  ["In an emergency", [["family", "Call buttons for family", "Names show. Numbers are not printed on the page, but the phone shows them when calling."], ["blood", "Blood group", ""], ["allergies", "Allergies", ""], ["medicines", "Medicines and conditions", ""], ["health", "Health insurance", "Company, policy number and helpline"]]],
  ["Contacting you", [["message", "Messages from strangers", "Opens WhatsApp or SMS to your number"], ["mobile", "Mobile number", "Shown with a call button"], ["social", "Instagram and Facebook", ""], ["email", "Email", ""]]],
  ["About you", [["photo", "Photo", "Shown on this phone only for now"], ["fullName", "Full name", "Off shows your first name"], ["area", "Area", ""]]],
];
export default function Page() {
  return <Biker title="What strangers see" nav>{(r, set) => <><p className="muted">Anyone who scans your sticker sees what is on here.</p>
    {G.map(([t, rows]) => <section className="stack" key={t}><h2>{t}</h2><div className="card">{rows.map(([k, l, n]) => <Row key={k} title={l} note={n || undefined} end={<Toggle on={r.privacy[k]} label={l} onChange={(v) => set({ privacy: { ...r.privacy, [k]: v } })} />} />)}</div></section>)}
    {!r.privacy.family && <div className="panel sos"><p><b>Family calls are off.</b> Someone who finds you can only call 112.</p></div>}
    {r.privacy.message && !r.privacy.mobile && <div className="panel amber"><p>Messages are on, so people who message you will still see your number in WhatsApp or SMS.</p></div>}
    <Link className="btn" href={"/s/" + r.code}><Eye size={20} aria-hidden /> See your page</Link></>}</Biker>;
}
