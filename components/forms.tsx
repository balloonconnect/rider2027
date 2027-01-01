"use client";
import { Check, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { BIKES, CARS, coloursFor, type Rider } from "@/lib/data";
import { cleanPlate, mobile10, shrinkPhoto } from "@/lib/util";
import { Avatar, Field } from "./ui";

export type Errors = Record<string, string>;
type P = { r: Rider; set: (p: Partial<Rider>) => void; e: Errors };
const mob = (v: string) => mobile10(v) || v;

export function checkPlate(r: Rider): Errors { return cleanPlate(r.plate) ? {} : { plate: "Check the number plate. For example, TN 38 AB 1234." }; }
export function checkAbout(r: Rider): Errors {
  const e: Errors = {}; if (!r.name.trim()) e.name = "Type your name."; if (!mobile10(r.mobile)) e.mobile = "Type a 10-digit mobile number.";
  if (r.email && !/^\S+@\S+\.\S+$/.test(r.email)) e.email = "Check the email address."; return e;
}
export function checkContacts(r: Rider): Errors {
  const e: Errors = {}; r.contacts.forEach((c, i) => { if (!c.name.trim()) e["n" + i] = "Type a name."; if (!mobile10(c.mobile)) e["m" + i] = "Type a 10-digit mobile number."; else if (mobile10(c.mobile) === mobile10(r.mobile)) e["m" + i] = "Use a different number from your own."; }); return e;
}
export const checkVehicle = (r: Rider): Errors => { const e: Errors = {}; if (!r.brand.trim()) e.brand = "Choose a brand."; if (!r.model.trim()) e.model = "Choose a model."; if (!r.colour) e.colour = "Choose a colour."; return e; };

export function PlateForm({ r, set, e }: P) {
  return <div className="stack"><div className="grid2">{(["bike", "car"] as const).map((k) => <button type="button" key={k} className="pick" aria-pressed={r.kind === k} onClick={() => r.kind !== k && set({ kind: k, brand: "", model: "", colour: "", theme: "RideSafe", words: k === "car" ? "In your way?" : "Rider hurt?" })}>{k === "bike" ? "Bike or scooter" : "Car"}</button>)}</div>
    <label className="field"><span>Number plate</span><span className="plate big"><i aria-hidden>IND</i><input value={r.plate} onChange={(x) => set({ plate: x.target.value })} placeholder="TN 38 AB 1234" maxLength={14} autoCapitalize="characters" aria-invalid={!!e.plate} /></span>{e.plate && <span className="err">{e.plate}</span>}</label></div>;
}
export function AboutForm({ r, set, e }: P) {
  const [err, setErr] = useState("");
  return <div className="stack wide"><div style={{ display: "flex", gap: 16, alignItems: "center" }}><Avatar src={r.photo} name={r.name} size={84} /><div className="stack tight"><label className="btn quiet mini" style={{ cursor: "pointer" }}>{r.photo ? "Change photo" : "Add your photo"}<input type="file" accept="image/*" style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} onChange={async (x) => { const f = x.target.files?.[0]; if (!f) return; try { set({ photo: await shrinkPhoto(f) }); setErr(""); } catch { setErr("That photo could not be opened. Try a JPG."); } }} /></label>{r.photo && <button type="button" className="small" style={{ minHeight: 32, textDecoration: "underline" }} onClick={() => set({ photo: undefined })}>Remove photo</button>}{err && <span className="small" style={{ color: "var(--sos-text)" }}>{err}</span>}</div></div>
    <Field label="Full name" value={r.name} onChange={(name) => set({ name })} error={e.name} autoComplete="name" max={60} />
    <Field label="Mobile number" value={r.mobile} onChange={(v) => set({ mobile: mob(v) })} error={e.mobile} inputMode="tel" autoComplete="tel" max={16} />
    <Field label="Email (optional, hidden by default)" value={r.email} onChange={(email) => set({ email })} error={e.email} inputMode="email" autoComplete="email" />
    <Field label="Instagram (optional)" value={r.instagram} onChange={(instagram) => set({ instagram })} placeholder="arjun.rides" />
    <Field label="Facebook (optional)" value={r.facebook} onChange={(facebook) => set({ facebook })} placeholder="arjun.mehta.rides" />
    <Field label="Area (optional, hidden by default)" value={r.area} onChange={(area) => set({ area })} placeholder="RS Puram, Coimbatore" /></div>;
}
export function VehicleForm({ r, set, e }: P) {
  const all = r.kind === "car" ? CARS : BIKES; const known = !r.brand || r.brand in all; const [other, setOther] = useState(!known);
  const models = all[r.brand] || []; const [om, setOm] = useState(!!r.model && !models.includes(r.model)); const err = (m?: string) => m && <p className="small" style={{ color: "var(--sos-text)" }}>{m}</p>;
  return <div className="stack" style={{ gap: 24 }}>
    <section className="stack"><h2>Brand</h2><div className="grid2">{Object.keys(all).map((b) => <button type="button" key={b} className="pick" aria-pressed={!other && r.brand === b} onClick={() => { setOther(false); setOm(false); set({ brand: b, model: "", colour: "", theme: "RideSafe" }); }}>{b}</button>)}<button type="button" className="pick" aria-pressed={other} onClick={() => { setOther(true); setOm(true); set({ brand: "", model: "", colour: "", theme: "RideSafe" }); }}>Other</button></div>{other && <Field label="Brand name" value={r.brand} onChange={(brand) => set({ brand })} max={30} />}{err(e.brand)}</section>
    {(r.brand || other) && <section className="stack"><h2>Model</h2>{!other && <div className="grid2">{models.map((m) => <button type="button" key={m} className="pick" aria-pressed={!om && r.model === m} onClick={() => { setOm(false); set({ model: m, colour: "", theme: "RideSafe" }); }}>{m}</button>)}<button type="button" className="pick" aria-pressed={om} onClick={() => { setOm(true); set({ model: "", colour: "", theme: "RideSafe" }); }}>Other</button></div>}{om && <Field label="Model name" value={r.model} onChange={(model) => set({ model })} max={30} />}{err(e.model)}</section>}
    {r.model && <section className="stack"><div><h2>Colour</h2><p className="small muted">Your app and emergency page change to match.</p></div><div className="swatches">{coloursFor(r.model).map((c) => { const on = r.colour === c.name; const light = ["White", "Yellow"].includes(c.name); return <button type="button" key={c.name} aria-pressed={on} onClick={() => set({ colour: c.name, theme: c.theme })}><i style={{ background: c.hex, color: light ? "#12183A" : "#fff" }}>{on && <Check aria-hidden />}</i>{c.name}</button>; })}</div>{err(e.colour)}</section>}
  </div>;
}
export function PapersForm({ r, set }: P) {
  return <div className="stack wide"><Field label="Insurance company (optional)" value={r.insurer} onChange={(insurer) => set({ insurer })} /><Field label="Insurance valid until" type="date" value={r.insuranceEnds} onChange={(insuranceEnds) => set({ insuranceEnds })} /><Field label="Pollution certificate valid until" type="date" value={r.pollutionEnds} onChange={(pollutionEnds) => set({ pollutionEnds })} /></div>;
}
export function ContactsForm({ r, set, e }: P) {
  const up = (i: number, p: object) => set({ contacts: r.contacts.map((c, k) => (k === i ? { ...c, ...p } : c)) });
  return <div className="stack wide">{r.contacts.map((c, i) => <div className="card pad stack" key={i}><div style={{ display: "flex", alignItems: "center" }}><h2 style={{ flex: 1 }}>{i === 0 ? "First person to call" : "Contact " + (i + 1)}</h2>{r.contacts.length > 1 && <button type="button" className="iconbtn" aria-label={"Remove contact " + (i + 1)} onClick={() => set({ contacts: r.contacts.filter((_, k) => k !== i) })}><Trash2 size={20} /></button>}</div>
    <Field label="Name" value={c.name} onChange={(name) => up(i, { name })} error={e["n" + i]} max={40} /><Field label="Who are they to you?" value={c.relation} onChange={(relation) => up(i, { relation })} options={["Wife", "Husband", "Mother", "Father", "Brother", "Sister", "Son", "Daughter", "Friend", "Family doctor", "Other"]} /><Field label="Mobile number" value={c.mobile} onChange={(v) => up(i, { mobile: mob(v) })} error={e["m" + i]} inputMode="tel" max={16} /></div>)}
    {r.contacts.length < 5 && <button type="button" className="btn quiet" onClick={() => set({ contacts: [...r.contacts, { name: "", relation: "", mobile: "" }] })}><Plus size={20} aria-hidden /> Add another person</button>}</div>;
}
export function MedicalForm({ r, set }: P) {
  const h = r.health || { company: "", policy: "", holder: r.name, ends: "", cover: "", helpline: "" }; const hs = (p: object) => set({ health: { ...h, ...p } });
  return <div className="stack" style={{ gap: 24 }}><section className="stack"><h2>Blood group</h2><div className="grid4">{["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((b) => <button type="button" key={b} className="pick" aria-pressed={r.blood === b} onClick={() => set({ blood: r.blood === b ? "" : b })}>{b}</button>)}</div>
    <Field label="Allergies" value={r.allergies} onChange={(allergies) => set({ allergies })} placeholder="For example, penicillin" /><Field label="Daily medicines" value={r.medicines} onChange={(medicines) => set({ medicines })} /><Field label="Health conditions" value={r.conditions} onChange={(conditions) => set({ conditions })} /></section>
    <section className="stack"><div><h2>Health insurance</h2><p className="small muted">Hospitals ask for this first. Leave it blank if you have none.</p></div><Field label="Insurance company" value={h.company} onChange={(company) => hs({ company })} /><Field label="Policy number" value={h.policy} onChange={(policy) => hs({ policy })} max={40} /><Field label="Policy holder" value={h.holder} onChange={(holder) => hs({ holder })} /><Field label="Valid until" type="date" value={h.ends} onChange={(ends) => hs({ ends })} /><Field label="Cover amount in rupees" value={h.cover} onChange={(cover) => hs({ cover: cover.replace(/[^\d,]/g, "") })} inputMode="numeric" /><Field label="Helpline number" value={h.helpline} onChange={(helpline) => hs({ helpline: helpline.replace(/[^\d +]/g, "") })} inputMode="tel" max={20} /></section></div>;
}
