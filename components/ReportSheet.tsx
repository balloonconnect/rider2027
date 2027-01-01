"use client";
import { Logo } from "./Logo";
import { Download, Printer, X } from "lucide-react";
import { createPortal } from "react-dom";
import type { Report } from "@/lib/db";
import { downloadCsv, showMobile } from "@/lib/util";
import { gps, mapUrl, stamp } from "./Requests";
/** One incident report on A4. It stays in English and prints or saves as a PDF. */
export default function ReportSheet({ r, close }: { r: Report; close: () => void }) {
  const csv = () => downloadCsv(r.no, ["Server time (UTC)", "Name typed", "Mobile typed", "Reason", "Message", "Latitude", "Longitude", "Accuracy in metres", "Google Maps", "IP address", "Device", "Browser ID", "Requests from this browser", "Request ID"], r.records.map((a) => [a.at, a.name, a.mobile, a.reason, a.message, a.lat ?? "", a.lng ?? "", a.acc ?? "", mapUrl(a), a.ip || "", a.device || "", a.session || "", a.same || 1, a.id]));
  return createPortal(<div className="report" data-en lang="en"><div className="reportbar noprint"><button className="btn mini" onClick={() => window.print()}><Printer size={18} aria-hidden /> Print or save as PDF</button><button className="btn mini plain" onClick={csv}><Download size={18} aria-hidden /> Spreadsheet</button><button className="iconbtn" style={{ margin: 0 }} aria-label="Close report" onClick={close}><X aria-hidden /></button></div>
    <article className="irep"><header><div><Logo on="light" width={150} /><strong>Incident report</strong></div><span>{r.no}</span></header>
      <dl><dt>Vehicle</dt><dd>{[r.plate, r.vehicle].filter(Boolean).join(", ")}</dd><dt>Owner</dt><dd>{r.owner}, {showMobile(r.mobile)}</dd><dt>QR ID</dt><dd>{r.qr}</dd><dt>Report made</dt><dd>{stamp(r.at)}</dd></dl>
      <h2>What happened</h2><p style={{ whiteSpace: "pre-wrap" }}>{r.note}</p>
      <h2>Records ({r.records.length})</h2>{r.records.map((a, i) => <section key={a.id}><h3>{i + 1}. {a.reason}, {stamp(a.at)}</h3><dl><dt>Name typed</dt><dd>{a.status === "Withdrawn" ? "Removed by the person" : a.name}</dd><dt>Mobile typed</dt><dd>{a.mobile ? showMobile(a.mobile) : "Removed by the person"}</dd>{a.message && <><dt>Message</dt><dd>{a.message}</dd></>}<dt>GPS location</dt><dd>{a.lat == null ? "Not shared" : <>{gps(a)}<br /><a href={mapUrl(a)}>{mapUrl(a)}</a></>}</dd><dt>IP address</dt><dd>{a.ip && a.ip !== "unknown" ? a.ip : "Not recorded"}</dd><dt>Device</dt><dd>{a.device || "Not recorded"}</dd><dt>Browser ID</dt><dd>{a.session || "Not recorded"}{(a.same || 0) > 1 && `, ${a.same} requests to this vehicle from the same browser`}</dd><dt>Request ID</dt><dd>{a.id}</dd></dl></section>)}
      <h2>About these records</h2><ul><li>The time is from our server when the request arrived. The person agreed on the form that these details are saved.</li><li>The name and mobile number were typed by the person. We did not check them.</li><li>An IP address shows the internet connection, not a person. Only the internet company can say who used it, when police ask with the exact time. Many phones can share one IP address.</li><li>GPS is saved only when the person allowed it.</li><li>RideSafe keeps a copy of this report for 1 year. Police can ask us to confirm it with the report number.</li></ul>
      <p className="hash">Record fingerprint (SHA-256): {r.hash}</p><div className="sign"><span>Signature</span><span>Date</span></div></article></div>, document.body);
}
