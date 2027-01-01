"use client";
import { Ban, Check, MapPin, Phone as PhoneIcon, Trash2 } from "lucide-react";
import type { Ask } from "@/lib/db";
import { showMobile, wa } from "@/lib/util";
import { Chip } from "./ui";
export const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const mapUrl = (a: { lat: number | null; lng: number | null }) => a.lat == null ? "" : `https://www.google.com/maps/search/?api=1&query=${a.lat},${a.lng}`;
const TONE = { New: "sos", Seen: "amber", Done: "off", Withdrawn: "off" } as const;
/** One person who asked to reach the family. */
export function AskCard({ a, act, busy }: { a: Ask; act?: (what: "Done" | "delete" | "block") => void; busy?: boolean }) {
  const gone = a.status === "Withdrawn";
  return <section className="card pad stack"><div className="split"><h2>{a.reason}</h2><Chip tone={TONE[a.status]}>{a.status}</Chip></div><p>{gone ? "This person removed their details." : <><b>{a.name}</b>, {showMobile(a.mobile)}</>}{a.message && <><br />{a.message}</>}<br /><span className="small muted">{when(a.at)}{a.device && ", " + a.device}{!gone && a.lat == null && ", location not shared"}</span></p>
    {!gone && <div className="btnrow"><a className="btn mini" href={"tel:+91" + a.mobile}><PhoneIcon size={18} aria-hidden /> Call</a><a className="btn mini quiet" href={wa(a.mobile, "I got your RideSafe message. Where are you now?")} target="_blank" rel="noopener noreferrer">WhatsApp</a>{a.lat != null && <a className="btn mini quiet" href={mapUrl(a)} target="_blank" rel="noopener noreferrer"><MapPin size={18} aria-hidden /> Map</a>}</div>}
    {act && <div className="btnrow">{a.status !== "Done" && !gone && <button className="btn mini plain" disabled={busy} onClick={() => act("Done")}><Check size={18} aria-hidden /> Mark done</button>}{!gone && <button className="btn mini plain" disabled={busy} onClick={() => act("block")}><Ban size={18} aria-hidden /> Block</button>}<button className="btn mini plain" disabled={busy} onClick={() => act("delete")}><Trash2 size={18} aria-hidden /> Delete</button></div>}</section>;
}
