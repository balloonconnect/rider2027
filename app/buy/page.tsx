"use client";
import { Check, MessageCircle, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AboutForm, checkAbout, checkContacts, checkMedical, checkPapers, checkPlate, checkVehicle, ContactsForm, MedicalForm, PapersForm, PlateForm, VehicleForm, type Errors } from "@/components/forms";
import PlanPick from "@/components/PlanPick";
import { useOffer } from "@/components/useOffer";
import { Field, Phone, Pin, Plate, Row, Sticker, Top } from "@/components/ui";
import { BLANK, SAMPLE_CODE, type Rider } from "@/lib/data";
import { db } from "@/lib/db";
import { lasts, stickersIn } from "@/lib/offers";
import { readRef } from "@/lib/sales";
import { useShop, useStore } from "@/lib/store";
import { cleanPlate, mobile10, rupees, showMobile, wa } from "@/lib/util";

const STEPS = [
  ["Start with you", "Your mobile number and PIN open your account on any phone."], ["Your number plate", "Type it as it is on the vehicle."], ["Your vehicle", "Pick the brand, model and colour, then add the insurance."],
  ["Who should we call?", "Add at least one person. Two or three is better."], ["Medical details", "All optional. They help a doctor treat you faster."], ["More about you", "All optional. You choose later what strangers can see."], ["Check and finish", ""],
];
export default function Buy() {
  const { ready, rider, sample, create, online } = useStore(); const [fresh, setFresh] = useState(false); const go = useRouter(); const shop = useShop(); const info = shop && shop !== "failed" ? shop : null; const selling = !!info?.open; const [pid, setPid] = useState(""); const P = info ? info.plans.find((p) => p.id === pid) || info.plans.find((p) => p.best) || info.plans[0] : null; const offer = useOffer(selling ? info : null, "plan", P?.price || 0);
  const [i, setI] = useState(0); const [r, setR] = useState<Rider>(() => structuredClone(BLANK)); const [pin, setPin] = useState(""); const [e, setE] = useState<Errors>({}); const [busy, setBusy] = useState(false); const [fail, setFail] = useState(""); const [used, setUsed] = useState(false); const [ok, setOk] = useState(false); const lead = useRef("");
  const [by, setBy] = useState("");
  useEffect(() => { setBy(readRef()?.seller || ""); setPid(new URLSearchParams(location.search).get("plan") || ""); try { const f = JSON.parse(sessionStorage.getItem("rs-fill") || "null"); if (f) setR((x) => ({ ...x, name: x.name || f.name || "", mobile: x.mobile || f.mobile || "" })); } catch { /* they can type it */ } }, []);
  const set = (p: Partial<Rider>) => { setR((x) => ({ ...x, ...p })); setE({}); setUsed(false); };
  useEffect(() => { window.scrollTo(0, 0); }, [i]);
  if (ready && rider && !sample && !ok && !fresh) return <Phone theme={rider.theme} night><Top title="RideSafe" back="/" /><main className="body"><div className="stack tight"><h1>You are already logged in</h1><p className="muted">{rider.name}, {rider.plate}</p></div><div className="stack"><button className="btn" disabled={!rider.hasPin || !online} onClick={() => setFresh(true)}><Plus size={20} aria-hidden /> Buy for a new vehicle</button><Link className="btn quiet" href="/owner/shop"><ShoppingBag size={20} aria-hidden /> {`More stickers for ${rider.plate}`}</Link><Link className="btn quiet" href="/owner">Open my account</Link></div>
    {!rider.hasPin ? <div className="panel amber" style={{ flexDirection: "column" }}><p><b>{`Create a PIN for ${rider.plate} first.`}</b> You need it to come back to this account.</p><Link className="btn mini" href="/owner/account?pin=1">Create PIN</Link></div> : <p className="small muted">{`A new vehicle needs a different mobile number. This phone then switches to the new account. Log in with your number and PIN to come back to ${rider.plate}.`}</p>}</main></Phone>;
  /** Lets the team see who started, so they can help. Returns true when the number already has an account. */
  const saveLead = async (x: Rider, step: string) => { lead.current ||= crypto.randomUUID(); return (await db.lead(lead.current, { name: x.name, mobile: mobile10(x.mobile), plate: cleanPlate(x.plate), vehicle: [x.brand, x.model, x.colour].filter(Boolean).join(" "), step })).used; };
  const next = async () => {
    const er: Errors = i === 0 ? { ...checkAbout(r), ...(/^\d{6}$/.test(pin) ? {} : { pin: "Choose a PIN with 6 digits." }) } : i === 1 ? checkPlate(r) : i === 2 ? { ...checkVehicle(r), ...checkPapers(r) } : i === 4 ? checkMedical(r) : i === 3 ? checkContacts(r) : i === 5 ? checkAbout(r) : i === 6 && selling && r.address.trim().length < 8 ? { address: "Type your full delivery address with the PIN code." } : {};
    if (Object.keys(er).length) { setE(er); setTimeout(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 0); return; }
    const x = { ...r, mobile: mobile10(r.mobile), plate: cleanPlate(r.plate) || r.plate }; setR(x);
    if (i === 0) { setBusy(true); const u = await saveLead(x, STEPS[1][0]).catch(() => false); setBusy(false); if (u) return setUsed(true); return setI(1); }
    if (i < 6) { saveLead(x, STEPS[i + 1][0]).catch(() => {}); return setI(i + 1); }
    setOk(true); setBusy(true); setFail("");
    try { const ordered = await create({ ...x, health: x.health?.company ? x.health : null }, pin, lead.current || crypto.randomUUID(), selling, offer.code, P?.id); go.push(ordered ? "/owner/orders?new=1" : "/owner/sticker?new=1"); }
    catch (er2) { setBusy(false); setOk(false); const m = String(er2); if (m.includes("weak_pin")) { setI(0); setE({ pin: "That PIN is too easy to guess. Choose another." }); } else if (m.includes("mobile_used")) { setI(0); setUsed(true); } else setFail("We could not save your details. Check your internet and try again. Nothing you typed is lost."); }
  };
  const f = { r, set, e };
  return <Phone theme={r.theme} night wide><Top title={`Step ${i + 1} of 7`} back={i || fresh ? undefined : "/"} onBack={i ? () => { setI(i - 1); setE({}); } : fresh ? () => setFresh(false) : undefined} end={<Link className="btn quiet mini" href="/owner">Owner login</Link>} /><main className="body checkout">
    <div className="stack" style={{ gap: 24 }}><div className="bars" aria-hidden>{STEPS.map((_, k) => <i key={k} className={k <= i ? "on" : ""} />)}</div><div className="stack tight"><h1>{STEPS[i][0]}</h1><p className="muted">{STEPS[i][1]}</p></div>
      {i === 0 && <>{by && <p className="panel act">{`${by} from RideSafe sales is helping you. They see your first name, order amount and whether you paid, nothing else.`}</p>}<AboutForm {...f} part="basic" /><Pin label="Choose a 6-digit PIN" value={pin} onChange={(v) => { setPin(v); setE({}); }} error={e.pin} fresh />{used && <div className="panel amber" role="alert" style={{ flexDirection: "column" }}><p><b>This mobile number already has an account.</b><br />Log in with your PIN, or use a different number.</p><Link className="btn mini" href="/owner">Log in</Link></div>}<p className="small muted">When you continue, we save your name, number and vehicle so our team can help if you get stuck. See our <Link href="/privacy" style={{ textDecoration: "underline" }}>privacy policy</Link>.</p></>}
      {i === 1 && <PlateForm {...f} />}{i === 2 && <><VehicleForm {...f} />{r.model && <section className="stack"><h2>Vehicle insurance</h2><PapersForm {...f} short /></section>}</>}{i === 3 && <ContactsForm {...f} />}{i === 4 && <MedicalForm {...f} />}{i === 5 && <AboutForm {...f} part="extra" />}
      {i === 6 && <><div className="card"><div className="row"><span className="t"><Plate n={r.plate} /></span><span className="strong">{r.brand} {r.model}</span></div><Row title={r.name} note={showMobile(r.mobile)} /><Row title={`${r.contacts.length} emergency contact${r.contacts.length > 1 ? "s" : ""}`} note={r.contacts.map((c) => c.name).join(", ")} /></div>{selling && P && <section className="stack"><div><h2>Choose a plan</h2><p className="small muted">Every plan has every feature. Free delivery.</p></div><PlanPick shop={info!} kind={r.kind} value={P.id} onChange={setPid} />{offer.box}</section>}
        {selling ? <Field label="Delivery address with PIN code" value={r.address} onChange={(address) => set({ address })} area error={e.address} max={300} /> : <div className="panel amber"><p><b>Sticker orders are not open yet.</b> You can set up your page now and order later.</p></div>}
        <div className="panel act"><p>Anyone who scans your sticker and types your number plate sees what is turned on under Privacy. That includes family names, medical details and your mobile number. You can change or delete them at any time. See our <Link href="/privacy" style={{ textDecoration: "underline" }}>privacy policy</Link> and <Link href="/terms" style={{ textDecoration: "underline" }}>terms</Link>.</p></div></>}
      {fail && <p className="panel sos" role="alert">{fail}</p>}
      <div className="foot"><button className="btn" onClick={next} disabled={busy}>{busy ? "Saving..." : i === 6 ? (selling ? `Agree and pay ${rupees(offer.total)}` : "Agree and finish") : i === 4 || i === 5 ? "Save and continue" : "Continue"}</button></div></div>
    <aside className="summary stack wide"><h2>Your RideSafe</h2><Sticker words={r.words} url={`https://ridesafe.com/${SAMPLE_CODE}`} link="Call 112 and family" /><div className="card">{selling && P && <Row title={P.name} note={`${lasts(P.months)}, free delivery`} end={<span className="title">{rupees(offer.total)}</span>} />}{P && <Row icon={Check} title={stickersIn(P, r.kind) || "Every feature"} />}<Row icon={Check} title="Emergency page with Call 112" /><Row icon={Check} title="Every feature" />{selling && <Row icon={Check} title="Access within 12 hours of payment" />}</div>{info?.whatsapp && <a className="btn quiet" href={wa(info.whatsapp, "I need help buying RideSafe stickers.")} target="_blank" rel="noopener noreferrer"><MessageCircle size={20} aria-hidden /> Need help?</a>}</aside>
  </main></Phone>;
}
