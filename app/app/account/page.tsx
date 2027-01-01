"use client";
import { Bike, CalendarCheck, FileText, HeartPulse, KeyRound, ShieldCheck, ShoppingBag, Trash2, UserRound, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { Avatar, Modal, Row } from "@/components/ui";
import { useStore } from "@/lib/store";
import { showDate, showMobile } from "@/lib/util";
export default function Page() {
  const [ask, setAsk] = useState(false); const { clear, key } = useStore(); const [fail, setFail] = useState(false); const [showKey, setShowKey] = useState(false); const [copied, setCopied] = useState(""); const go = useRouter();
  return <Biker title="Account" nav>{(r) => <><div style={{ display: "flex", gap: 16, alignItems: "center" }}><Avatar src={r.photo} name={r.name} /><div><p className="title">{r.name}</p><p className="muted">{showMobile(r.mobile)}</p></div></div>
    <section className="stack"><h2>Your details</h2><div className="card"><Row icon={UserRound} title="My profile" note="Photo, mobile, email, social" href="/app/edit?part=about" /><Row icon={Bike} title="My vehicle" note={[r.brand, r.model, r.colour].filter(Boolean).join(", ")} href="/app/edit?part=vehicle" /><Row icon={Users} title="Emergency contacts" note={r.contacts.length + " saved"} href="/app/edit?part=contacts" /><Row icon={HeartPulse} title="Medical and health insurance" href="/app/edit?part=medical" /><Row icon={ShieldCheck} title="Insurance and pollution dates" href="/app/edit?part=papers" /></div></section>
    <section className="stack"><h2>Plan and orders</h2><div className="card"><Row icon={CalendarCheck} title="My plan" note={"Until " + showDate(r.planEnds)} href="/app/plan" /><Row icon={ShoppingBag} title="Order stickers" href="/app/shop" /><Row icon={FileText} title="Documents" href="/app/documents" /></div></section>
    {key && <section className="stack"><h2>Your account</h2><div className="card"><Row icon={KeyRound} title="Save my private key" note="You need it to open this account on another phone" onClick={() => setShowKey(true)} /></div></section>}
    <div className="card"><Row icon={Trash2} tone="var(--sos-text)" title="Delete my details" note="Removes everything, and your sticker stops" onClick={() => setAsk(true)} /></div>
    {ask && <Modal title="Delete your details?" onClose={() => setAsk(false)}><p>This removes your profile, contacts and orders everywhere. Your sticker stops working. It cannot be undone.</p><button className="btn sos" onClick={async () => { setFail(false); try { await clear(); go.push("/"); } catch { setFail(true); } }}>Delete</button>{fail && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>Not deleted. Check your internet and try again.</p>}<button className="btn quiet" autoFocus onClick={() => setAsk(false)}>Keep my details</button></Modal>}
    {showKey && <Modal title="Your private key" onClose={() => setShowKey(false)}><p>Keep this somewhere safe, such as a note only you can open. Anyone who has it can change your account. We cannot recover it for you.</p><code style={{ overflowWrap: "anywhere", background: "var(--sunken)", padding: 12, borderRadius: 10 }}>{key}</code><button className="btn" autoFocus onClick={async () => { try { await navigator.clipboard.writeText(key); setCopied("Copied."); } catch { setCopied("Press and hold the key to copy it."); } }}>Copy key</button>{copied && <p role="status" className="small center">{copied}</p>}<button className="btn quiet" onClick={() => setShowKey(false)}>Close</button></Modal>}</>}</Biker>;
}
