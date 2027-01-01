"use client";
import { MapPin, Phone as PhoneIcon } from "lucide-react";
import type { Ask } from "@/lib/db";
import { showMobile, wa } from "@/lib/util";
import { Chip } from "./ui";
export const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
/** The exact time on our server, to the second. Internet companies need it to trace an IP address. */
export const stamp = (iso: string) => { const d = new Date(iso); const f = (z: string, o: object) => d.toLocaleString("en-IN", { timeZone: z, hour: "numeric", minute: "2-digit", second: "2-digit", ...o }); return `${f("Asia/Kolkata", { day: "numeric", month: "short", year: "numeric" })} IST (${f("UTC", { hour12: false, hour: "2-digit" })} UTC)`; };
type At = { lat: number | null; lng: number | null; acc?: number | null };
export const mapUrl = (a: At) => a.lat == null ? "" : `https://www.google.com/maps/search/?api=1&query=${a.lat},${a.lng}`;
export const gps = (a: At) => a.lat == null ? "Not shared" : `${a.lat}, ${a.lng}${a.acc ? ` (within ${a.acc} m)` : ""}`;
/** One person who asked to reach the family. A record: it cannot be changed or deleted here. */
export function AskCard({ a, fresh, plate }: { a: Ask; fresh?: boolean; plate?: boolean }) {
  const gone = a.status === "Withdrawn";
  return <section className="card pad stack"><div className="split"><h2>{a.reason}</h2>{fresh ? <Chip tone="sos">New</Chip> : (a.same || 0) > 1 && <Chip tone="amber">{`${a.same} requests`}</Chip>}</div><p>{gone ? "This person removed their name and number." : <><b>{a.name}</b>, {showMobile(a.mobile)}</>}{a.message && <><br />{a.message}</>}</p>
    <dl className="facts">{plate && a.plate && <><dt>Vehicle</dt><dd>{a.plate}</dd></>}<dt>Server time</dt><dd>{a.ip === undefined ? when(a.at) : stamp(a.at)}</dd><dt>GPS location</dt><dd>{gps(a)}</dd>{a.ip !== undefined && <><dt>IP address</dt><dd>{a.ip && a.ip !== "unknown" ? a.ip : "Not recorded"}</dd><dt>Device</dt><dd>{a.device || "Not recorded"}</dd><dt>Browser ID</dt><dd>{a.session || "Not recorded"}</dd></>}</dl>
    {((a.same || 0) > 1 || (a.opens || 0) > 2) && <p className="small" style={{ color: "var(--amber-text)" }}>{`The same browser sent ${a.same} request${a.same === 1 ? "" : "s"} and opened your page ${Math.max(1, a.opens || 0)} time${(a.opens || 0) < 2 ? "" : "s"}.`}</p>}
    {!gone && <div className="btnrow"><a className="btn mini" href={"tel:+91" + a.mobile}><PhoneIcon size={18} aria-hidden /> Call</a><a className="btn mini quiet" href={wa(a.mobile, "I got your RideSafe message. Where are you now?")} target="_blank" rel="noopener noreferrer">WhatsApp</a>{a.lat != null && <a className="btn mini quiet" href={mapUrl(a)} target="_blank" rel="noopener noreferrer"><MapPin size={18} aria-hidden /> Open in Google Maps</a>}</div>}</section>;
}
