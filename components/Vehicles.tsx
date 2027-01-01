"use client";
import { Bike, Car, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BLANK, type Rider, type VehicleInfo } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cleanPlate } from "@/lib/util";
import { checkPapers, checkPlate, checkVehicle, PapersForm, PlateForm, VehicleForm, type Errors } from "./forms";
export const EXTRA = 249;
export const vState = (v: VehicleInfo): [string, "good" | "amber" | "sos"] => (v.pending ? ["Waiting for payment", "amber"] : v.off ? ["Not active", "sos"] : ["Working", "good"]);
/** Lets the owner change which vehicle the whole app is showing. */
export function VehicleBar({ r }: { r: Rider }) {
  const { switchTo } = useStore(); const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const list = r.vehicles || []; if (list.length < 2) return null;
  return <div className="body vbar"><div className="vpick" role="group" aria-label="Choose a vehicle">{list.map((v) => { const I = v.kind === "car" ? Car : Bike; const on = v.id === r.vehicleId; return <button key={v.id} type="button" className="pick" aria-pressed={on} disabled={!!busy} onClick={async () => { if (on) return; setBusy(v.id); setErr(""); try { await switchTo(v.id); } catch { setErr("Not changed. Check your internet and try again."); } setBusy(""); }}><I size={20} aria-hidden /><span><b data-en>{v.plate}</b><span className="small">{busy === v.id ? "Opening..." : v.vehicle}</span></span>{!on && v.news > 0 && <i aria-label={`${v.news} new`}>{v.news}</i>}</button>; })}<Link className="pick add" href="/owner/vehicles?add=1" aria-label="Add a vehicle"><Plus size={20} aria-hidden /></Link></div>{err && <p className="small" role="alert" style={{ color: "var(--sos-text)" }}>{err}</p>}</div>;
}
/** Number plate, brand, model, colour and insurance of one more vehicle. Family and medical details are shared. */
export function VehicleAdd({ taken, save, cancel, label = "Add this vehicle", start }: { taken: string[]; save: (v: Rider) => Promise<void> | void; cancel: () => void; label?: string; start?: Partial<Rider> }) {
  const [r, setR] = useState<Rider>(() => ({ ...structuredClone(BLANK), ...start })); const [e, setE] = useState<Errors>({}); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const set = (p: Partial<Rider>) => { setR((x) => ({ ...x, ...p })); setE({}); setErr(""); }; const f = { r, set, e };
  const done = async () => { const x: Errors = { ...checkPlate(r), ...checkVehicle(r), ...checkPapers(r) }; const p = cleanPlate(r.plate); if (p && taken.includes(p)) x.plate = "You already added this vehicle."; setE(x); if (Object.keys(x).length) { setTimeout(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 0); return setErr("Check the details marked in red."); } setBusy(true); try { await save({ ...r, plate: p }); } catch (y) { setErr(String(y).includes("same_plate") ? "You already added this vehicle." : String(y).includes("too_many") ? "One account can have 10 vehicles." : "Not saved. Check your internet and try again."); setBusy(false); } };
  return <div className="stack" style={{ gap: 24 }}><PlateForm {...f} /><VehicleForm key={r.kind} {...f} />{r.model && <section className="stack"><h2>Vehicle insurance</h2><PapersForm {...f} short /></section>}{err && <p className="panel sos" role="alert">{err}</p>}<div className="stack"><button type="button" className="btn" disabled={busy} onClick={done}>{busy ? "Saving..." : label}</button><button type="button" className="btn quiet" onClick={cancel}>Cancel</button></div></div>;
}
