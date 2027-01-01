"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AboutForm, checkAbout, checkContacts, checkPlate, checkVehicle, ContactsForm, MedicalForm, PapersForm, PlateForm, VehicleForm, type Errors } from "@/components/forms";
import { Choice, Field, Phone, Plate, Row, Top } from "@/components/ui";
import { BLANK, PRICES, type Rider } from "@/lib/data";
import { reason } from "@/lib/db";
import { useStore } from "@/lib/store";
import { cleanPlate, rupees, showMobile } from "@/lib/util";

const STEPS = [
  ["Your number plate", "Type it as it is on the vehicle."], ["About you", "You choose later what strangers can see."], ["Your vehicle", "Pick the brand, model and colour."],
  ["Who should we call?", "Add at least one person. Two or three is better."], ["Medical details", "All optional. They help a doctor treat you faster."], ["Insurance and pollution", "So we can remind you before they end."], ["Choose your plan", "Every feature is in every plan."], ["Check and finish", ""],
];
const PLANS = [["me", "Just me", "2 stickers"], ["two", "Two riders", "4 stickers"], ["four", "Family of 4", "8 stickers"]] as const;
export default function Start() {
  const { ready, rider, sample, old, start } = useStore(); const go = useRouter();
  const [i, setI] = useState(0); const [r, setR] = useState<Rider>(() => structuredClone(BLANK)); const [e, setE] = useState<Errors>({}); const [plan, setPlan] = useState<(typeof PLANS)[number][0]>("me"); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const set = (p: Partial<Rider>) => { setR((x) => ({ ...x, ...p })); setE({}); };
  useEffect(() => { window.scrollTo(0, 0); }, [i]);
  if (ready && ((rider && !sample) || old) && !ok) return <Phone theme={(rider || old)!.theme} night><Top title="RideSafe" back="/" /><main className="body"><div className="stack tight"><h1>You already have a sticker here</h1><p className="muted">{(rider || old)!.name}, {(rider || old)!.plate}. Each phone keeps one rider.</p></div><div className="stack"><Link className="btn" href="/app">Open my account</Link></div><p className="small muted center">Setting up someone else? Use their phone, then they keep their own private link.</p></main></Phone>;
  const next = async () => {
    const er = i === 0 ? checkPlate(r) : i === 1 ? checkAbout(r) : i === 2 ? checkVehicle(r) : i === 3 ? checkContacts(r) : i === 7 && !r.address.trim() ? { address: "Type the delivery address." } : {};
    if (Object.keys(er).length) { setE(er); setTimeout(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 0); return; }
    if (i === 0) setR((x) => ({ ...x, plate: cleanPlate(x.plate) })); if (i < 7) return setI(i + 1);
    const p = PLANS.find((x) => x[0] === plan)!; setBusy(true); setErr(""); setOk(true);
    try { await start({ ...r, health: r.health?.company ? r.health : null }, { address: r.address, items: `${p[1]}, ${p[2]}`, total: PRICES.plan[plan] }); go.push("/app/sticker?new=1"); } catch (x) { setErr(reason(x)); setOk(false); setBusy(false); }
  };
  const f = { r, set, e };
  return <Phone theme={r.theme} night><Top title={`Step ${i + 1} of 8`} back={i ? undefined : "/"} onBack={i ? () => setI(i - 1) : undefined} /><main className="body">
    <div className="bars" aria-hidden>{STEPS.map((_, k) => <i key={k} className={k <= i ? "on" : ""} />)}</div><div className="stack tight"><h1>{STEPS[i][0]}</h1><p className="muted">{STEPS[i][1]}</p></div>
    {i === 0 && <PlateForm {...f} />}{i === 1 && <AboutForm {...f} />}{i === 2 && <VehicleForm {...f} />}{i === 3 && <ContactsForm {...f} />}{i === 4 && <MedicalForm {...f} />}{i === 5 && <PapersForm {...f} />}
    {i === 6 && <><div className="stack" role="radiogroup" aria-label="Plan">{PLANS.map(([k, n, s]) => <Choice key={k} on={plan === k} title={`${n}, ${rupees(PRICES.plan[k])}`} note={`${s}. Then ${rupees(PRICES.renew[k])} a year.`} onClick={() => setPlan(k)} />)}</div><p className="small muted">Sample prices, not final. Delivery is free. 10 or more vehicles? We quote a price.</p></>}
    {i === 7 && <><div className="card"><div className="row"><span className="t"><Plate n={r.plate} /></span><span className="strong">{r.brand} {r.model}</span></div><Row title={r.name} note={showMobile(r.mobile)} /><Row title={`${r.contacts.length} emergency contact${r.contacts.length > 1 ? "s" : ""}`} note={r.contacts.map((c) => c.name).join(", ")} /><Row title={PLANS.find((x) => x[0] === plan)![1] + " plan"} note={rupees(PRICES.plan[plan]) + " for the first year"} /></div><Field label="Delivery address" value={r.address} onChange={(address) => set({ address })} area error={e.address} max={200} /><div className="panel amber"><p><b>Test version.</b> No payment is taken and no sticker is posted. Your details are saved in the RideSafe database, and people who scan your sticker see only what you allow.</p></div></>}
    <div className="foot">{err && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>{err}</p>}<button className="btn" disabled={busy} onClick={next}>{busy ? "Saving..." : i === 7 ? "Finish" : i === 4 || i === 5 ? "Save and continue" : "Continue"}</button></div>
  </main></Phone>;
}
