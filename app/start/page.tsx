"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AboutForm, checkAbout, checkContacts, checkPlate, checkVehicle, ContactsForm, MedicalForm, PapersForm, PlateForm, VehicleForm, type Errors } from "@/components/forms";
import { Field, Phone, Plate, Row, Top } from "@/components/ui";
import { BLANK, type Rider } from "@/lib/data";
import { useShop, useStore } from "@/lib/store";
import { cleanPlate, rupees, showMobile } from "@/lib/util";

const STEPS = [
  ["Your number plate", "Type it as it is on the vehicle."], ["About you", "You choose later what strangers can see."], ["Your vehicle", "Pick the brand, model and colour."],
  ["Who should we call?", "Add at least one person. Two or three is better."], ["Medical details", "All optional. They help a doctor treat you faster."], ["Insurance and pollution", "So we can remind you before they end."], ["Check and finish", ""],
];
export default function Start() {
  const { ready, rider, sample, create } = useStore(); const [busy, setBusy] = useState(false); const [fail, setFail] = useState(""); const go = useRouter(); const shop = useShop(); const selling = !!shop && shop !== "failed" && shop.open;
  const [i, setI] = useState(0); const [r, setR] = useState<Rider>(() => structuredClone(BLANK)); const [e, setE] = useState<Errors>({}); const [ok, setOk] = useState(false);
  const set = (p: Partial<Rider>) => { setR((x) => ({ ...x, ...p })); setE({}); };
  useEffect(() => { window.scrollTo(0, 0); }, [i]);
  if (ready && rider && !sample && !ok) return <Phone theme={rider.theme} night><Top title="RideSafe" back="/" /><main className="body"><div className="stack tight"><h1>You already have a sticker here</h1><p className="muted">{rider.name}, {rider.plate}. Each phone keeps one rider.</p></div><div className="stack"><Link className="btn" href="/app">Open my account</Link></div><p className="small muted center">To start again, go to Account and choose Delete my details.</p></main></Phone>;
  const next = async () => {
    const er = i === 0 ? checkPlate(r) : i === 1 ? checkAbout(r) : i === 2 ? checkVehicle(r) : i === 3 ? checkContacts(r) : i === 6 && selling && r.address.trim().length < 8 ? { address: "Type your full delivery address with the PIN code." } : {};
    if (Object.keys(er).length) { setE(er); setTimeout(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 0); return; }
    if (i === 0) setR((x) => ({ ...x, plate: cleanPlate(x.plate) })); if (i < 6) return setI(i + 1);
    setOk(true); setBusy(true); setFail("");
    try { const ordered = await create({ ...r, health: r.health?.company ? r.health : null }, selling); go.push(ordered ? "/app/orders?new=1" : "/app/sticker?new=1"); }
    catch { setBusy(false); setFail("We could not save your details. Check your internet and try again. Nothing you typed is lost."); }
  };
  const f = { r, set, e };
  return <Phone theme={r.theme} night><Top title={`Step ${i + 1} of 7`} back={i ? undefined : "/"} onBack={i ? () => setI(i - 1) : undefined} /><main className="body">
    <div className="bars" aria-hidden>{STEPS.map((_, k) => <i key={k} className={k <= i ? "on" : ""} />)}</div><div className="stack tight"><h1>{STEPS[i][0]}</h1><p className="muted">{STEPS[i][1]}</p></div>
    {i === 0 && <PlateForm {...f} />}{i === 1 && <AboutForm {...f} />}{i === 2 && <VehicleForm {...f} />}{i === 3 && <ContactsForm {...f} />}{i === 4 && <MedicalForm {...f} />}{i === 5 && <PapersForm {...f} />}
    {i === 6 && <><div className="card"><div className="row"><span className="t"><Plate n={r.plate} /></span><span className="strong">{r.brand} {r.model}</span></div><Row title={r.name} note={showMobile(r.mobile)} /><Row title={`${r.contacts.length} emergency contact${r.contacts.length > 1 ? "s" : ""}`} note={r.contacts.map((c) => c.name).join(", ")} />{selling && <Row title="First year" note={r.kind === "car" ? "2 car stickers, free delivery" : "1 helmet and 1 bike sticker, free delivery"} end={<span className="strong">{rupees(shop.prices.plan)}</span>} />}</div>
      {selling ? <Field label="Delivery address with PIN code" value={r.address} onChange={(address) => set({ address })} area error={e.address} max={300} /> : <div className="panel amber"><p><b>Sticker orders are not open yet.</b> You can set up your page now and order later.</p></div>}
      <div className="panel act"><p>Anyone who scans your sticker sees what is turned on under Privacy. That includes family names, medical details and your mobile number. You can change or delete them at any time. See our <Link href="/privacy" style={{ textDecoration: "underline" }}>privacy policy</Link> and <Link href="/terms" style={{ textDecoration: "underline" }}>terms</Link>.</p></div></>}
    {fail && <p className="panel sos" role="alert">{fail}</p>}
    <div className="foot"><button className="btn" onClick={next} disabled={busy}>{busy ? "Saving..." : i === 6 ? (selling ? "Agree and pay" : "Agree and finish") : i === 4 || i === 5 ? "Save and continue" : "Continue"}</button></div>
  </main></Phone>;
}
