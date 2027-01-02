"use client";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import type { Hist } from "@/lib/db";
import { when } from "./Requests";
import { Chip } from "./ui";
const clock = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", second: "2-digit" });
/** How long after the time before it. */
const gap = (a: string, b?: string) => { if (!b) return ""; const s = Math.max(0, Math.round((+new Date(a) - +new Date(b)) / 1000)); return s < 60 ? `${s} sec later` : s < 3600 ? `${Math.round(s / 60)} min later` : s < 172800 ? `${Math.round(s / 3600)} hr later` : `${Math.round(s / 86400)} days later`; };
export const times = (n: number) => `Opened ${n} time${n === 1 ? "" : "s"}`;
/** All the times of one IP address, newest first. */
export function Times({ h, plate }: { h: Hist; plate?: boolean }) {
  const [open, setOpen] = useState(false);
  return <div className="stack" style={{ gap: 8 }}><button type="button" className="btn mini plain" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />} {open ? "Hide times" : "See all times"}</button>
    {open && <ol className="timeline">{h.times.map((x, i) => <li key={i} className={x.reason ? "hot" : ""}><b>{clock(x.at)}</b><span>{x.reason ? <>{"Asked for the family"}{", "}<span>{x.reason}</span>{x.who && <>{", "}<span data-en>{x.who}</span></>}</> : "Opened the page"}</span><span className="muted">{[gap(x.at, h.times[i + 1]?.at), plate && x.plate, x.device].filter(Boolean).map((y, j) => <span key={j}>{j > 0 && ", "}<span>{y}</span></span>)}</span></li>)}</ol>}{open && h.opens + h.asks > h.times.length && <p className="small muted">Only the last 100 times are shown.</p>}</div>;
}
/** Everyone who opened a page in the last 30 days, by IP address. */
export default function History({ list, plate, find = "" }: { list: Hist[] | null; plate?: boolean; find?: string }) {
  const [n, setN] = useState(10); const f = find.trim().toLowerCase(); const l = list?.filter((h) => !f || (h.ip + " " + h.times.map((x) => `${x.plate} ${x.plate?.replace(/ /g, "")} ${x.who}`).join(" ")).toLowerCase().includes(f));
  return <section className="stack"><div><h2>Page history</h2><p className="small muted">Every time someone opened the page in the last 30 days, by IP address. Many people on mobile internet can share one IP address, so check the phone type too.</p></div>
    {!l ? <p className="muted" role="status">Opening...</p> : !l.length ? <p className="muted">Nobody has opened it yet.</p> : <div className="cards">{l.slice(0, n).map((h) => <section className="card pad stack" key={h.ip} style={{ gap: 12 }}><div className="split"><h3>{h.ip}</h3><Chip tone={h.opens >= 5 || h.vehicles > 2 ? "amber" : "off"}>{times(h.opens)}</Chip></div>
      <dl className="facts"><dt>First time</dt><dd>{when(h.first)}</dd><dt>Last time</dt><dd>{when(h.last)}</dd><dt>Contact requests</dt><dd>{h.asks}</dd><dt>Browsers</dt><dd>{h.browsers}</dd>{plate && <><dt>Vehicles</dt><dd>{h.vehicles}</dd></>}</dl><Times h={h} plate={plate} /></section>)}</div>}
    {l && l.length > n && <button type="button" className="btn quiet" onClick={() => setN(n + 20)}>Show more</button>}</section>;
}
