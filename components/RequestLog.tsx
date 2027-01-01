"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import type { Safety } from "@/lib/admin";
import { downloadCsv, showMobile, today } from "@/lib/util";
import { gps, mapUrl, stamp } from "./Requests";
import { Chip } from "./ui";
type Q = Safety["requests"][number]; const real = (x: string | null) => (x && x !== "unknown" ? x : "");
/** A read-only record of who asked for a family, to trace misuse. */
export default function RequestLog({ list }: { list: Q[] | null }) {
  const [q, setQ] = useState(""); const [again, setAgain] = useState(false); if (!list) return <p className="muted" role="status">Opening...</p>;
  const same = (a: Q) => list.filter((b) => (a.mobile && b.mobile === a.mobile) || (a.sid && b.sid === a.sid) || (real(a.ip) && b.ip === a.ip)); const has = (a: Q) => [a.name, a.mobile, a.plate, a.plate.replace(/ /g, ""), a.owner, a.qr, a.ip, a.reason].join(" ").toLowerCase().includes(q.trim().toLowerCase());
  const shown = list.filter((a) => has(a) && (!again || same(a).length > 1));
  const cells = (a: Q): [string, React.ReactNode][] => { const s = same(a); const cars = new Set(s.map((x) => x.qr)).size; return [["Server time", stamp(a.at)], ["Person", <>{a.status === "Withdrawn" ? "Removed their name and number" : <>{a.name}<br /><a href={"tel:+91" + a.mobile} style={{ textDecoration: "underline" }}>{showMobile(a.mobile)}</a></>}</>], ["Reason", <>{a.reason}{a.message && <><br /><span className="muted">{a.message}</span></>}</>], ["Vehicle", <>{a.plate}<br /><span className="muted">{a.owner}, {a.qr}</span></>], ["GPS location", a.lat == null ? "Not shared" : <a href={mapUrl(a)} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>{gps(a)}</a>], ["IP address", real(a.ip) || "Not recorded"], ["Device", <>{a.device || "Not recorded"}<br /><span className="muted">{a.sid && "Session " + a.sid.slice(0, 6)}</span></>], ["Seen before", s.length > 1 ? <Chip tone={cars > 1 ? "sos" : "amber"}>{`${s.length} requests${cars > 1 ? `, ${cars} vehicles` : ""}`}</Chip> : "First time"]]; };
  const H = ["Server time", "Person", "Reason", "Vehicle", "GPS location", "IP address", "Device", "Seen before"];
  return <><p className="muted">A record of everyone who asked to reach a family, to trace misuse. Names and numbers are typed by the person and not checked. “Seen before” matches the same mobile number, browser or IP address. To block someone, open Safety.</p>
    <div className="btnrow"><input className="search" type="search" aria-label="Search requests" placeholder="Search mobile, IP, plate or name" value={q} onChange={(e) => setQ(e.target.value)} /><button className="pick" style={{ width: "auto", flex: "none", minHeight: 44, padding: "8px 16px" }} aria-pressed={again} onClick={() => setAgain(!again)}>Repeat people only</button><button className="btn mini plain" onClick={() => downloadCsv("RideSafe contact requests " + today(), ["Server time (UTC)", "Name", "Mobile", "Reason", "Message", "Vehicle", "Owner", "QR ID", "Latitude", "Longitude", "Accuracy in metres", "IP address", "Device", "Session", "Requests by same person"], shown.map((a) => [a.at, a.name, a.mobile, a.reason, a.message, a.plate, a.owner, a.qr, a.lat ?? "", a.lng ?? "", a.acc ?? "", a.ip || "", a.device || "", a.sid, same(a).length]))}><Download size={18} aria-hidden /> Download</button></div>
    <div className="tablewrap stackable"><table><thead><tr>{H.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{shown.length ? shown.map((a) => <tr key={a.id}>{cells(a).map(([h, c]) => <td key={h} data-label={h}><div>{c}</div></td>)}</tr>) : <tr><td colSpan={8}>{list.length ? "No request matches that." : "No requests yet."}</td></tr>}</tbody></table></div></>;
}
