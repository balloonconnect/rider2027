"use client";
import { Ban, Check, FileText } from "lucide-react";
import { useState } from "react";
import { adminGuard, type Safety as S } from "@/lib/admin";
import { notSaved } from "@/lib/util";
import RequestLog from "./RequestLog";
import { when } from "./Requests";
import type { Report } from "@/lib/db";
import ReportSheet from "./ReportSheet";
import { Chip, Modal, Row } from "./ui";
const short = (s: string) => (s ? s.slice(0, 6) + "..." : "Erased");
/** Contact requests, suspicious activity, visits and blocks. */
export default function Safety({ view, d, reload }: { view: "requests" | "safety"; d: S | null; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [ask, setAsk] = useState<{ key: string; label: string } | null>(null); const [days, setDays] = useState(7);
  const [rep, setRep] = useState<Report | null>(null); const act = async (what: string, id: string, n = 0) => { setBusy(true); setErr(""); try { await adminGuard(what, id, n); await reload(); } catch (e) { setErr(notSaved(e)); } setBusy(false); };
  const Block = ({ sid, ip }: { sid: string | null; ip: string | null }) => <>{sid && <button className="btn mini plain" disabled={busy} onClick={() => setAsk({ key: "s:" + sid, label: "this browser session" })}><Ban size={16} aria-hidden /> Block session</button>}{ip && ip !== "unknown" && <button className="btn mini plain" disabled={busy} onClick={() => setAsk({ key: "i:" + ip, label: "everyone on network " + ip })}>Block IP</button>}</>;
  if (rep) return <ReportSheet r={rep} close={() => setRep(null)} />;
  if (!d) return <p className="muted" role="status">Opening...</p>;
  return <>{err && <p className="panel sos" role="alert">{err}</p>}
    {view === "requests" && <RequestLog list={d.requests} />}
    {view === "safety" && <><section className="stack"><h2>Suspicious activity</h2>{d.alerts.length ? <div className="cards">{d.alerts.map((a) => <section className="card pad stack" key={a.id}><div className="split"><h2>{a.kind}</h2><Chip tone={a.open ? "sos" : "off"}>{a.open ? "Open" : "Closed"}</Chip></div><p>{a.detail}<br /><span className="small muted">{[a.plate, when(a.at), a.ip && "IP " + a.ip, a.sid && "session " + short(a.sid)].filter(Boolean).join(", ")}</span></p><div className="btnrow">{a.open && <button className="btn mini plain" disabled={busy} onClick={() => act("close", String(a.id))}><Check size={16} aria-hidden /> Close</button>}<Block sid={a.sid} ip={a.ip} /></div></section>)}</div> : <p className="card pad muted">Nothing suspicious.</p>}</section>
      <section className="stack"><div><h2>Incident reports</h2><p className="small muted">Made by owners for a police complaint. The records in them are kept for 1 year. If police ask, match the report number here.</p></div><div className="card">{d.reports.length ? d.reports.map((r) => <Row key={r.no} icon={FileText} title={r.no} note={`${r.plate}, ${r.owner}, ${r.records.length} record${r.records.length > 1 ? "s" : ""}, ${when(r.at)}`} onClick={() => setRep(r)} />) : <p className="muted" style={{ padding: 16 }}>No reports yet.</p>}</div></section>
      <section className="stack"><h2>Blocked now</h2><div className="card">{d.blocks.length ? d.blocks.map((b) => <div className="row" key={b.id}><span className="t"><span className="strong">{b.key.startsWith("i:") ? "IP " + b.key.slice(2) : "Session " + short(b.key.slice(2))}</span><span className="small muted">{b.why}{b.plate && ", only for " + b.plate}, until {when(b.until)}</span></span><button className="btn mini plain" disabled={busy} onClick={() => act("unblock", String(b.id))}>Unblock</button></div>) : <p className="muted" style={{ padding: 16 }}>Nobody is blocked.</p>}</div></section>
      <section className="stack"><div><h2>Visits</h2><p className="small muted">Each time a page is opened. Deleted after 30 days.</p></div><div className="tablewrap stackable"><table><thead><tr>{["When", "Vehicle", "QR ID", "Device", "IP address", "Session", "Block"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{d.visits.length ? d.visits.map((v, i) => <tr key={i}>{[["When", when(v.at)], ["Vehicle", v.plate], ["QR ID", v.qr], ["Device", v.device], ["IP address", v.ip], ["Session", short(v.sid)]].map(([h, x]) => <td key={h} data-label={h}>{x}</td>)}<td data-label="Block"><span className="btnrow"><Block sid={v.sid} ip={v.ip} /></span></td></tr>) : <tr><td colSpan={7}>No visits yet.</td></tr>}</tbody></table></div></section></>}
    {ask && <Modal title="Block" onClose={() => setAsk(null)}><p>Block {ask.label}? They see only Call 112.{ask.key.startsWith("i:") && " Many people on mobile internet share one IP, so a real helper could be blocked too. Blocking the session is safer."}</p><div className="grid2" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>{[1, 7, 30].map((n) => <button key={n} className="pick" aria-pressed={days === n} onClick={() => setDays(n)}>{n} day{n > 1 ? "s" : ""}</button>)}</div><button className="btn sos" onClick={() => { act("block", ask.key, days); setAsk(null); }}>Block</button><button className="btn quiet" autoFocus onClick={() => setAsk(null)}>Cancel</button></Modal>}</>;
}
