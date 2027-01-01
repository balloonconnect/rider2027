"use client";
import { useState } from "react";
import { adminPlan, type AdminRider } from "@/lib/admin";
import { addYear, isoDate, notSaved, showDate, showMobile, today, wa } from "@/lib/util";
import { Field, Modal, Row, Toggle } from "./ui";
/** Turn one owner's plan on or off, and set when it ends. */
export default function PlanControl({ r, close, reload }: { r: AdminRider; close: (msg?: string) => void; reload: () => Promise<void> }) {
  const over = !!r.ends && r.ends < today(); const [on, setOn] = useState(!r.paused && !over); const [ends, setEnds] = useState(r.ends); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const from = ends && ends > today() ? ends : today(); const plus = (d: number) => { const x = new Date(from + "T12:00:00"); x.setDate(x.getDate() + d); setEnds(isoDate(x)); setOn(true); setErr(""); };
  const save = async () => { if (on && ends && ends < today()) return setErr("This end date has passed. Choose a later date, or add a year."); setBusy(true); setErr(""); try { await adminPlan(r.id, on, ends); await reload(); close(on ? `${r.name} is active${ends ? " until " + showDate(ends) : ""}.` : `${r.name} is not active now.`); } catch (e) { setErr(String(e).includes("bad_date") ? "Check the end date." : notSaved(e)); setBusy(false); } };
  return <Modal title={r.name} onClose={() => close()}><p className="muted">{r.plate}, {showMobile(r.mobile)}</p>
    <div className="card inset"><Row title={on ? "Active" : "Not active"} note={on ? "Every feature works" : "Only Call 112, family and medical details work"} end={<Toggle on={on} label="Plan active" onChange={(v) => { setOn(v); setErr(""); if (v && ends && ends < today()) setEnds(addYear(today())); }} />} /></div>
    <Field label="Plan ends on" type="date" value={ends} onChange={(v) => { setEnds(v); setErr(""); }} hint={ends ? undefined : "Empty means no end date"} />
    <div className="btnrow"><button type="button" className="btn mini plain" onClick={() => plus(30)}>Add 30 days</button><button type="button" className="btn mini plain" onClick={() => { setEnds(addYear(from)); setOn(true); setErr(""); }}>Add 1 year</button>{ends && <button type="button" className="btn mini plain" onClick={() => { setEnds(""); setErr(""); }}>No end date</button>}</div>
    {err && <p className="small" role="alert" style={{ color: "var(--sos-text)" }}>{err}</p>}<button className="btn" disabled={busy} onClick={save}>{busy ? "Saving..." : "Save"}</button>
    {(over || r.paused) && <a className="btn quiet" href={wa(r.mobile, `Hello ${r.name.split(" ")[0]}, your RideSafe package for ${r.plate} is not active. Call 112 and family contacts still work. To turn on everything again, log in and buy a package: ${location.origin}/owner/plan`)} target="_blank" rel="noopener noreferrer">Remind on WhatsApp</a>}<button className="btn quiet" onClick={() => close()}>Cancel</button></Modal>;
}
