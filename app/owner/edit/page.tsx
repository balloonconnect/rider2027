"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AboutForm, checkAbout, checkContacts, checkMedical, checkPapers, checkPlate, checkVehicle, ContactsForm, MedicalForm, PapersForm, PlateForm, VehicleForm, type Errors } from "@/components/forms";
import { Biker } from "@/components/Gate";
import type { Rider } from "@/lib/data";
import { cleanPlate } from "@/lib/util";
const T: Record<string, string> = { about: "My profile", vehicle: "My vehicle", contacts: "Emergency contacts", medical: "Medical details", papers: "Insurance and pollution" };
function Form({ rider, save, part }: { rider: Rider; save: (p: Partial<Rider>) => void; part: string }) {
  const [r, setR] = useState(rider); const [e, setE] = useState<Errors>({}); const go = useRouter(); const f = { r, set: (p: Partial<Rider>) => { setR((x) => ({ ...x, ...p })); setE({}); }, e };
  const done = () => { const er = part === "about" ? checkAbout(r) : part === "contacts" ? checkContacts(r) : part === "vehicle" ? { ...checkPlate(r), ...checkVehicle(r) } : part === "papers" ? checkPapers(r) : part === "medical" ? checkMedical(r) : {}; if (Object.keys(er).length) return setE(er); save({ ...r, plate: cleanPlate(r.plate) || r.plate, health: r.health?.company ? r.health : null }); go.back(); };
  return <>{part === "about" && <AboutForm {...f} />}{part === "vehicle" && <><PlateForm {...f} /><VehicleForm {...f} /></>}{part === "contacts" && <ContactsForm {...f} />}{part === "medical" && <MedicalForm {...f} />}{part === "papers" && <PapersForm {...f} />}{Object.keys(e).length > 0 && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>Check the details marked in red.</p>}<div className="foot"><button className="btn" onClick={done}>Save</button></div></>;
}
function Inner() { const q = useSearchParams().get("part") || ""; const part = q in T ? q : "about"; return <Biker title={T[part]} back="/owner/account">{(r, set) => <Form key={part} rider={r} save={set} part={part} />}</Biker>; }
export default function Page() { return <Suspense><Inner /></Suspense>; }
