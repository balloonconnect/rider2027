"use client";
import { MapPin, Phone as PhoneIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Ask, Hist } from "@/lib/db";
import { showMobile, wa } from "@/lib/util";
import { Times, times } from "./History";
import { Chip } from "./ui";
export const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
/** The exact time on our server, to the second. Internet companies need it to trace an IP address. */
export const stamp = (iso: string) => { const d = new Date(iso); const f = (z: string, o: object) => d.toLocaleString("en-IN", { timeZone: z, hour: "numeric", minute: "2-digit", second: "2-digit", ...o }); return `${f("Asia/Kolkata", { day: "numeric", month: "short", year: "numeric" })} IST (${f("UTC", { hour12: false, hour: "2-digit" })} UTC)`; };
type At = { lat: number | null; lng: number | null; acc?: number | null };
export const mapUrl = (a: At) => a.lat == null ? "" : `https://www.google.com/maps/search/?api=1&query=${a.lat},${a.lng}`;
export const gps = (a: At) => a.lat == null ? "Not shared" : `${a.lat}, ${a.lng}${a.acc ? ` (within ${a.acc} m)` : ""}`;
const faces = new Map<string, string>();
/** The selfie, loaded when the card comes on the screen. */
export function Face({ id, load }: { id: string; load: () => Promise<string | null> }) {
  const [p, setP] = useState(faces.get(id) || ""); const [bad, setBad] = useState(false); const [big, setBig] = useState(false); const [n, setN] = useState(0); const box = useRef<HTMLDivElement>(null); const get = useRef(load); useEffect(() => { get.current = load; });
  useEffect(() => { if (p || !box.current) return; const o = new IntersectionObserver((e) => { if (!e[0].isIntersecting) return; o.disconnect(); get.current().then((x) => { if (x?.startsWith("data:image/jpeg;base64,")) { faces.set(id, x); setP(x); } else setBad(true); }).catch(() => setBad(true)); }, { rootMargin: "400px" }); o.observe(box.current); return () => o.disconnect(); }, [id, p, n]);
  if (p) return <button type="button" className={"facebtn" + (big ? " big" : "")} aria-pressed={big} aria-label={big ? "Make smaller" : "Make bigger"} onClick={() => setBig(!big)}><img className="facepic" src={p} alt="Selfie of the person who asked" /></button>;
  return <div ref={box}>{bad ? <button type="button" className="btn mini plain" onClick={() => { setBad(false); setN(n + 1); }}>See selfie</button> : <p className="small muted">Opening...</p>}</div>;
}
/** One person who asked to reach the family. A record: it cannot be changed here. */
export function AskCard({ a, fresh, plate, face, hist }: { hist?: Hist; face?: () => Promise<string | null>; a: Ask; fresh?: boolean; plate?: boolean }) {
  const gone = a.status === "Withdrawn";
  return <section className="card pad stack"><div className="split"><h2>{a.reason}</h2>{fresh ? <Chip tone="sos">New</Chip> : (a.same || 0) > 1 && <Chip tone="amber">{`${a.same} requests`}</Chip>}</div><p>{gone ? "This person removed their name and number." : <><b>{a.name}</b>, {showMobile(a.mobile)}</>}{a.message && <><br />{a.message}</>}</p>
    <dl className="facts">{plate && a.plate && <><dt>Vehicle</dt><dd>{a.plate}</dd></>}<dt>Server time</dt><dd>{a.ip === undefined ? when(a.at) : stamp(a.at)}</dd><dt>GPS location</dt><dd>{gps(a)}</dd>{a.ip !== undefined && <><dt>IP address</dt><dd>{a.ip && a.ip !== "unknown" ? a.ip : "Not recorded"}</dd><dt>Device</dt><dd>{a.device || "Not recorded"}</dd><dt>Browser ID</dt><dd>{a.session || "Not recorded"}</dd></>}</dl>
    {!hist && ((a.same || 0) > 1 || (a.opens || 0) > 2) && <p className="small" style={{ color: "var(--amber-text)" }}>{`The same browser sent ${a.same} request${a.same === 1 ? "" : "s"} and opened your page ${Math.max(1, a.opens || 0)} time${(a.opens || 0) < 2 ? "" : "s"}.`}</p>}
    {!gone && face && (a.selfie ? <Face id={a.id} load={face} /> : <p className="small muted">No selfie</p>)}
    {face && <p className="small muted">{a.auto || a.answer === "Accepted" ? "Family numbers opened after the selfie" : "Family numbers stayed closed"}</p>}
    {hist && <div className="stack" style={{ gap: 8 }}><p className="small"><b>{hist.ip}</b>{": "}<span>{times(hist.opens)}</span></p><Times h={hist} /></div>}
    {!gone && <div className="btnrow"><a className="btn mini" href={"tel:+91" + a.mobile}><PhoneIcon size={18} aria-hidden /> Call</a><a className="btn mini quiet" href={wa(a.mobile, "I got your RideSafe message. Where are you now?")} target="_blank" rel="noopener noreferrer">WhatsApp</a>{a.lat != null && <a className="btn mini quiet" href={mapUrl(a)} target="_blank" rel="noopener noreferrer"><MapPin size={18} aria-hidden /> Open in Google Maps</a>}</div>}</section>;
}
