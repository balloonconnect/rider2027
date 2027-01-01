"use client";
import { Bike, CalendarCheck, FileText, HeartPulse, RefreshCw, ShieldCheck, ShoppingBag, Trash2, UserRound, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { Avatar, Modal, Row } from "@/components/ui";
import { KeepLink } from "@/components/PrivateLink";
import { reason } from "@/lib/db";
import { useStore } from "@/lib/store";
import { showDate, showMobile } from "@/lib/util";
export default function Page() {
  const [ask, setAsk] = useState<"" | "delete" | "link">(""); const [err, setErr] = useState(""); const { remove, replaceLink, sample } = useStore(); const run = async (f: () => Promise<void>, then: () => void) => { setErr(""); try { await f(); then(); } catch (e) { setErr(reason(e)); } }; const go = useRouter();
  return <Biker title="Account" nav>{(r) => <><div style={{ display: "flex", gap: 16, alignItems: "center" }}><Avatar src={r.photo} name={r.name} /><div><p className="title">{r.name}</p><p className="muted">{showMobile(r.mobile)}</p></div></div>
    <section className="stack"><h2>Your details</h2><div className="card"><Row icon={UserRound} title="My profile" note="Photo, mobile, email, social" href="/app/edit?part=about" /><Row icon={Bike} title="My vehicle" note={[r.brand, r.model, r.colour].filter(Boolean).join(", ")} href="/app/edit?part=vehicle" /><Row icon={Users} title="Emergency contacts" note={r.contacts.length + " saved"} href="/app/edit?part=contacts" /><Row icon={HeartPulse} title="Medical and health insurance" href="/app/edit?part=medical" /><Row icon={ShieldCheck} title="Insurance and pollution dates" href="/app/edit?part=papers" /></div></section>
    <section className="stack"><h2>Plan and orders</h2><div className="card"><Row icon={CalendarCheck} title="My plan" note={"Until " + showDate(r.planEnds)} href="/app/plan" /><Row icon={ShoppingBag} title="Order stickers" href="/app/shop" /><Row icon={FileText} title="Documents" href="/app/documents" /></div></section>
    {!sample && <section className="stack"><h2>Use on another phone</h2><p className="muted">Open your private link on the other phone. Anyone who has it can see and change everything, so never share it with others.</p><KeepLink quiet /><div className="card"><Row icon={RefreshCw} title="Make a new private link" note="If someone else has seen the old one" onClick={() => { setErr(""); setAsk("link"); }} /></div></section>}
    <div className="card"><Row icon={Trash2} tone="var(--sos-text)" title="Delete my details" note={sample ? "Removes the sample from this phone" : "Your sticker stops working"} onClick={() => { setErr(""); setAsk("delete"); }} /></div>
    {ask === "delete" && <Modal title="Delete your details?" onClose={() => setAsk("")}><p>This removes your profile, contacts and orders everywhere, and your sticker stops working. It cannot be undone.</p>{err && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>{err}</p>}<button className="btn sos" onClick={() => run(remove, () => go.push("/"))}>Delete</button><button className="btn quiet" autoFocus onClick={() => setAsk("")}>Keep my details</button></Modal>}
    {ask === "link" && <Modal title="Make a new private link?" onClose={() => setAsk("")}><p>The old link stops working, and other phones using it are signed out. Your sticker does not change. Save the new link after this.</p>{err && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>{err}</p>}<button className="btn" autoFocus onClick={() => run(replaceLink, () => setAsk(""))}>Make new link</button><button className="btn quiet" onClick={() => setAsk("")}>Cancel</button></Modal>}</>}</Biker>;
}
