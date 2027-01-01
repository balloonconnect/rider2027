"use client";
import { Check, ExternalLink, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { BIKES, CARS, coloursFor, DOCS, type DocKind, type Privacy, type Rider } from "@/lib/data";
import { isFolder } from "@/lib/drive";
import { useShop } from "@/lib/store";
import { cleanPlate, mobile10, safeLink, today, yearsSince } from "@/lib/util";
import PhotoCrop from "./PhotoCrop";
import PickContact from "./PickContact";
import { Avatar, Field, Row, Toggle } from "./ui";

export type Errors = Record<string, string>;
type P = { r: Rider; set: (p: Partial<Rider>) => void; e: Errors };
const mob = (v: string) => mobile10(v) || v;

export function checkPlate(r: Rider): Errors { return cleanPlate(r.plate) ? {} : { plate: "Check the number plate. For example, TN 38 AB 1234." }; }
export function checkAbout(r: Rider): Errors {
  const e: Errors = {}; if (!r.name.trim()) e.name = "Type your name."; if (!mobile10(r.mobile)) e.mobile = "Type a 10-digit mobile number.";
  if (r.email && !/^\S+@\S+\.\S+$/.test(r.email)) e.email = "Check the email address."; if (r.dob) { const a = yearsSince(r.dob); if (!(a >= 0 && a <= 120)) e.dob = "Check the date of birth."; else if (a < 18) e.dob = "RideSafe is for people aged 18 and over."; } return e;
}
export function checkContacts(r: Rider): Errors {
  const e: Errors = {}; r.contacts.forEach((c, i) => { if (!c.name.trim()) e["n" + i] = "Type a name."; if (!mobile10(c.mobile)) e["m" + i] = "Type a 10-digit mobile number."; else if (mobile10(c.mobile) === mobile10(r.mobile)) e["m" + i] = "Use a different number from your own."; }); return e;
}
export const checkVehicle = (r: Rider): Errors => { const e: Errors = {}; if (!r.brand.trim()) e.brand = "Choose a brand."; if (!r.model.trim()) e.model = "Choose a model."; if (!r.colour) e.colour = "Choose a colour."; if (r.bought && (r.bought > today() || r.bought < "1950-01-01")) e.bought = "Check this date. It cannot be in the future."; return e; };

export function PlateForm({ r, set, e }: P) {
  return <div className="stack"><div className="grid2">{(["bike", "car"] as const).map((k) => <button type="button" key={k} className="pick" aria-pressed={r.kind === k} onClick={() => r.kind !== k && set({ kind: k, brand: "", model: "", colour: "", theme: "RideSafe", words: k === "car" ? "In your way?" : "Rider hurt?" })}>{k === "bike" ? "Bike or scooter" : "Car"}</button>)}</div>
    <label className="field"><span>Number plate</span><span className="plate big"><i aria-hidden>IND</i><input value={r.plate} onChange={(x) => set({ plate: x.target.value })} placeholder="TN 38 AB 1234" maxLength={14} autoCapitalize="characters" aria-invalid={!!e.plate} /></span>{e.plate && <span className="err">{e.plate}</span>}</label></div>;
}
/** part: "basic" asks only name and mobile, "extra" asks the rest. */
export function AboutForm({ r, set, e, part }: P & { part?: "basic" | "extra" }) {
  const [crop, setCrop] = useState<Blob | null>(null);
  return <div className="stack wide">{part !== "basic" && <div style={{ display: "flex", gap: 16, alignItems: "center" }}><Avatar src={r.photo} name={r.name} size={96} /><div className="stack" style={{ gap: 8 }}><label className="btn quiet mini file">{r.photo ? "Change photo" : "Add your photo"}<input type="file" accept="image/*" onChange={(x) => { const f = x.target.files?.[0]; if (f) setCrop(f); x.target.value = ""; }} /></label>{r.photo && <div style={{ display: "flex", gap: 16 }}><button type="button" className="textbtn" onClick={async () => setCrop(await (await fetch(r.photo!)).blob())}>Adjust</button><button type="button" className="textbtn" onClick={() => set({ photo: undefined })}>Remove</button></div>}</div></div>}
    {crop && <PhotoCrop file={crop} onCancel={() => setCrop(null)} onDone={(photo) => { set({ photo }); setCrop(null); }} />}
    <div className="fields">
    {part !== "extra" && <><Field label="Full name" value={r.name} onChange={(name) => set({ name })} error={e.name} autoComplete="name" max={60} />
    <Field label="Mobile number" value={r.mobile} onChange={(v) => set({ mobile: mob(v) })} error={e.mobile} inputMode="tel" autoComplete="tel" max={16} /></>}
    {part !== "basic" && <><Field label="Date of birth (optional, private)" type="date" value={r.dob || ""} onChange={(dob) => set({ dob })} error={e.dob} autoComplete="bday" />
    <Field label="Email (optional, hidden by default)" value={r.email} onChange={(email) => set({ email })} error={e.email} inputMode="email" autoComplete="email" />
    <Field label="Instagram (optional)" value={r.instagram} onChange={(instagram) => set({ instagram })} placeholder="arjun.rides" />
    <Field label="Facebook (optional)" value={r.facebook} onChange={(facebook) => set({ facebook })} placeholder="arjun.mehta.rides" />
    <Field label="Area (optional, hidden by default)" value={r.area} onChange={(area) => set({ area })} placeholder="RS Puram, Coimbatore" /></>}</div></div>;
}
export function VehicleForm({ r, set, e }: P) {
  const shop = useShop(); const cat = shop && shop !== "failed" ? shop.catalog : null; const all = r.kind === "car" ? cat?.car || CARS : cat?.bike || BIKES; const known = !r.brand || r.brand in all; const [other, setOther] = useState(!known);
  const models = all[r.brand] || []; const [om, setOm] = useState(!!r.model && !models.includes(r.model)); const err = (m?: string) => m && <p className="small" style={{ color: "var(--sos-text)" }}>{m}</p>;
  return <div className="stack" style={{ gap: 24 }}>
    <section className="stack"><h2>Brand</h2><div className="picks">{Object.keys(all).map((b) => <button type="button" key={b} className="pick" aria-pressed={!other && r.brand === b} onClick={() => { setOther(false); setOm(false); set({ brand: b, model: "", colour: "", theme: "RideSafe" }); }}>{b}</button>)}<button type="button" className="pick" aria-pressed={other} onClick={() => { setOther(true); setOm(true); set({ brand: "", model: "", colour: "", theme: "RideSafe" }); }}>Other</button></div>{other && <Field label="Brand name" value={r.brand} onChange={(brand) => set({ brand })} max={30} />}{err(e.brand)}</section>
    {(r.brand || other) && <section className="stack"><h2>Model</h2>{!other && <div className="picks">{models.map((m) => <button type="button" key={m} className="pick" aria-pressed={!om && r.model === m} onClick={() => { setOm(false); set({ model: m, colour: "", theme: "RideSafe" }); }}>{m}</button>)}<button type="button" className="pick" aria-pressed={om} onClick={() => { setOm(true); set({ model: "", colour: "", theme: "RideSafe" }); }}>Other</button></div>}{om && <Field label="Model name" value={r.model} onChange={(model) => set({ model })} max={30} />}{err(e.model)}</section>}
    {r.model && <section className="stack"><div><h2>Colour</h2><p className="small muted">Your app and emergency page change to match.</p></div><div className="swatches">{coloursFor(r.model).map((c) => { const on = r.colour === c.name; const light = ["White", "Yellow"].includes(c.name); return <button type="button" key={c.name} aria-pressed={on} onClick={() => set({ colour: c.name, theme: c.theme })}><i style={{ background: c.hex, color: light ? "#12183A" : "#fff" }}>{on && <Check aria-hidden />}</i>{c.name}</button>; })}</div>{err(e.colour)}</section>}
    {r.model && <div className="fields"><Field label="Date you bought it (optional, private)" type="date" value={r.bought || ""} onChange={(bought) => set({ bought })} error={e.bought} /></div>}
  </div>;
}
export function PapersForm({ r, set, e, short }: P & { short?: boolean }) {
  return <div className="fields"><Field label="Insurance company" value={r.insurer} onChange={(insurer) => set({ insurer })} error={e.insurer} hint="Example: New India Assurance, ICICI Lombard" max={60} /><Field label="Insurance valid until" type="date" value={r.insuranceEnds} onChange={(insuranceEnds) => set({ insuranceEnds })} />{!short && <Field label="Pollution certificate valid until" type="date" value={r.pollutionEnds} onChange={(pollutionEnds) => set({ pollutionEnds })} />}</div>;
}
export function ContactsForm({ r, set, e }: P) {
  const up = (i: number, p: object) => set({ contacts: r.contacts.map((c, k) => (k === i ? { ...c, ...p } : c)) });
  return <div className="stack wide">{r.contacts.map((c, i) => <div className="card pad stack" key={i}><div style={{ display: "flex", alignItems: "center" }}><h2 style={{ flex: 1 }}>{i === 0 ? "First person to call" : "Contact " + (i + 1)}</h2>{r.contacts.length > 1 && <button type="button" className="iconbtn" aria-label={"Remove contact " + (i + 1)} onClick={() => set({ contacts: r.contacts.filter((_, k) => k !== i) })}><Trash2 size={20} /></button>}</div>
    <div className="fields"><Field label="Name" value={c.name} onChange={(name) => up(i, { name })} error={e["n" + i]} max={40} /><Field label="Who are they to you?" value={c.relation} onChange={(relation) => up(i, { relation })} options={["Wife", "Husband", "Mother", "Father", "Brother", "Sister", "Son", "Daughter", "Friend", "Family doctor", "Other"]} /><Field label="Mobile number" value={c.mobile} onChange={(v) => up(i, { mobile: mob(v) })} error={e["m" + i]} inputMode="tel" max={16} side={<PickContact onPick={(name, mobile) => up(i, { mobile, ...(c.name.trim() ? {} : { name }) })} />} /></div></div>)}
    {r.contacts.length < 5 && <button type="button" className="btn quiet" onClick={() => set({ contacts: [...r.contacts, { name: "", relation: "", mobile: "" }] })}><Plus size={20} aria-hidden /> Add another person</button>}</div>;
}
/** Once any policy detail is typed, the company name is needed too. */
export const checkMedical = (r: Rider): Errors => { const h = r.health; return h && !h.company.trim() && (h.policy || h.ends || h.cover || h.helpline).trim() ? { hcompany: "Type the insurance company." } : {}; };
export const checkPapers = (r: Rider): Errors => (r.insurer.trim() ? {} : { insurer: "Type the insurance company." });
export function MedicalForm({ r, set, e }: P) {
  const h = r.health || { company: "", policy: "", holder: r.name, ends: "", cover: "", helpline: "" }; const hs = (p: object) => set({ health: { ...h, ...p } });
  return <div className="stack" style={{ gap: 24 }}><section className="stack"><h2>Blood group</h2><div className="grid4">{["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((b) => <button type="button" key={b} className="pick" aria-pressed={r.blood === b} onClick={() => set({ blood: r.blood === b ? "" : b })}>{b}</button>)}</div>
    <div className="fields"><Field label="Allergies" value={r.allergies} onChange={(allergies) => set({ allergies })} hint="Example: penicillin, peanuts, dust" /><Field label="Daily medicines" value={r.medicines} onChange={(medicines) => set({ medicines })} hint="Example: Metformin 500 mg, morning and night" /><Field label="Health conditions" value={r.conditions} onChange={(conditions) => set({ conditions })} hint="Example: diabetes, asthma, high blood pressure" /></div></section>
    <section className="stack"><div><h2>Health insurance</h2><p className="small muted">Hospitals ask for this first. Leave it blank if you have none.</p></div><div className="fields"><Field label="Insurance company" value={h.company} onChange={(company) => hs({ company })} error={e.hcompany} /><Field label="Policy number" value={h.policy} onChange={(policy) => hs({ policy })} max={40} /><Field label="Policy holder" value={h.holder} onChange={(holder) => hs({ holder })} /><Field label="Valid until" type="date" value={h.ends} onChange={(ends) => hs({ ends })} /><Field label="Cover amount in rupees" value={h.cover} onChange={(cover) => hs({ cover: cover.replace(/[^\d,]/g, "") })} inputMode="numeric" /><Field label="Helpline number" value={h.helpline} onChange={(helpline) => hs({ helpline: helpline.replace(/[^\d +]/g, "") })} inputMode="tel" max={20} /></div></section></div>;
}

/** Turns what was typed into clean Google Drive links. */
export function checkDocs(r: Rider): Errors { const e: Errors = {}; for (const [k] of DOCS) { const v = r.docs[k]?.link.trim(); if (!v) continue; const u = safeLink(v); if (!u || !/^https:\/\/(drive|docs)\.google\.com\/[A-Za-z0-9/_?=&.%#+-]+$/.test(u)) e["d" + k] = "Paste a Google Drive link. It starts with https://drive.google.com/"; } return e; }
export const cleanDocs = (r: Rider): Rider["docs"] => Object.fromEntries(DOCS.filter(([k]) => r.docs[k]?.link.trim()).map(([k]) => [k, { ...r.docs[k]!, link: safeLink(r.docs[k]!.link.trim()) }]));
export function DocsForm({ r, set, e }: P) {
  const up = (k: DocKind, p: object) => set({ docs: { ...r.docs, [k]: { ...(r.docs[k] || { link: "", qr: false, police: true }), ...p } } });
  return <div className="cards">{DOCS.map(([k, l]) => { const d = r.docs[k]; const has = !!d?.link.trim(); const open = has && safeLink(d!.link); return <section className="card pad stack" key={k}><div className="split"><h2>{l}</h2>{open && <a className="textbtn" href={open} target="_blank" rel="noopener noreferrer" aria-label={"Open " + l}><ExternalLink size={18} aria-hidden /> Open</a>}</div>
    <Field label="Google Drive link" value={d?.link || ""} onChange={(link) => up(k, { link })} error={e["d" + k]} placeholder="https://drive.google.com/..." max={400} autoComplete="off" />{has && isFolder(d!.link) && <p className="panel amber">This is a folder, so it cannot open as a picture. Open the file itself, tap Share, and copy that link.</p>}
    <div className={"switches" + (has ? "" : " off")}><div className="split"><span><b>Anyone who scans</b><br /><span className="small muted">Shows on your QR page</span></span><Toggle on={has && !!d?.qr} label={l + ": anyone who scans"} onChange={(qr) => has && up(k, { qr })} /></div><div className="split"><span><b>Police</b><br /><span className="small muted">Opens with your police code</span></span><Toggle on={has && !!d?.police} label={l + ": police"} onChange={(police) => has && up(k, { police })} /></div></div></section>; })}</div>;
}
export const PRIVACY_ROWS: [string, [keyof Privacy, string, string][]][] = [
  ["In an emergency", [["family", "Call buttons for family", "Names show. Numbers open only after a helper sends the contact form."], ["blood", "Blood group", ""], ["allergies", "Allergies", ""], ["medicines", "Medicines and conditions", ""], ["health", "Health insurance", "Company, policy number and helpline"]]],
  ["Contacting the owner", [["message", "Messages from strangers", "Opens WhatsApp or SMS"], ["mobile", "Mobile number", "Shown with a call button"], ["social", "Instagram and Facebook", ""], ["email", "Email", ""]]],
  ["About the owner", [["photo", "Photo", "Helps people know who it is"], ["fullName", "Full name", "Off shows the first name"], ["age", "Age", "Helps a doctor. Your date of birth never shows."], ["plate", "Open with number plate", "The sticker QR needs this. Off means only your private link works."], ["area", "Area", ""], ["others", "My other vehicles", "The helper can choose between your vehicles"]]],
];
export function PrivacyForm({ r, set }: Omit<P, "e">) {
  return <div className="cards">{PRIVACY_ROWS.map(([t, rows]) => <section className="stack" key={t}><h2>{t}</h2><div className="card">{rows.map(([k, l, n]) => <Row key={k} title={l} note={n || undefined} end={<Toggle on={k === "plate" || k === "others" ? r.privacy[k] !== false : !!r.privacy[k]} label={l} onChange={(v) => set({ privacy: { ...r.privacy, [k]: v } })} />} />)}</div></section>)}</div>;
}
