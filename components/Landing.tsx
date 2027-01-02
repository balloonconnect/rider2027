"use client";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { Ambulance, Bell, Bike, Calendar, Camera, CarFront, CircleParking, FileText, Fingerprint, HeartPulse, History, Languages, MapPin, MoveHorizontal, Palette, Pause, Phone, Play, QrCode, ScanFace, Send, Share2, Shield, ShieldCheck, SlidersHorizontal, UserLock, Users, Wrench, type LucideIcon } from "lucide-react";
export type Group = [string, string, [string, string][]];
/** One icon for each feature, in the same order as the lists on the home page. */
const ICONS: LucideIcon[][] = [[Phone, Users, MapPin, Camera, HeartPulse, Ambulance, Share2, Languages], [SlidersHorizontal, ScanFace, History, Fingerprint, Shield, ShieldCheck, UserLock], [FileText, Send, CarFront, Shield, Wrench, Calendar], [CircleParking, Bell, Palette, Bike]];
export function Features({ groups }: { groups: Group[] }) {
  const [on, setOn] = useState(0); const all = on === groups.length; const count = groups.reduce((n, g) => n + g[2].length, 0);
  return <div className="ln-feat"><div className="ln-tabs" role="group" aria-label="Features">{[...groups.map((g) => [g[0], g[2].length] as const), ["All", count] as const].map(([t, n], i) => <button key={t} type="button" aria-pressed={on === i} onClick={() => setOn(i)}><span>{t}</span><small>{n}</small></button>)}</div>
    {groups.map(([t, , l], g) => <ul key={t} className="ln-cards" hidden={!all && on !== g}>{l.map(([a, b], i) => { const I = ICONS[g]?.[i] ?? QrCode; return <li key={a}><I size={26} aria-hidden /><h3>{a}</h3><p>{b}</p></li>; })}</ul>)}</div>;
}
const ROWS = [["emergency", "home-owner", 0, "documents", "request", 1], ["privacy", 2, "scan", "service", 3, "history", "sticker"]] as const;
/** A tilted wall of real RideSafe screens and stickers. It moves slowly and can be paused. */
export function Wall({ stickers }: { stickers: ReactNode[] }) {
  const [still, setStill] = useState(false);
  return <div className={"ln-wall" + (still ? " still" : "")}><div className="ln-clip" aria-hidden><div className="ln-tilt">{ROWS.map((r, i) => <div className={"ln-row r" + i} key={i}>{[0, 1].map((k) => <div className="ln-set" key={k}>{r.map((x) => typeof x === "number" ? <div className="ln-stk" key={x}>{stickers[x]}</div> : <div className="ln-shot" key={x}><Image src={`/screens/${x}.webp`} alt="" width={585} height={1200} sizes="280px" loading={i || k ? "lazy" : "eager"} /></div>)}</div>)}</div>)}</div></div>
    <button type="button" className="ln-pause" onClick={() => setStill(!still)}>{still ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}<span>{still ? "Play" : "Pause"}</span></button></div>;
}
/** The same helper page in two languages. Drag or use the arrow keys to compare. */
export function Language() {
  const [v, setV] = useState(50);
  return <div className="ln-langbox"><div className="ln-phone ln-compare" style={{ "--v": v + "%" } as React.CSSProperties}><Image src="/screens/emergency.webp" alt="The helper page in English" width={585} height={1200} sizes="340px" /><Image className="over" src="/screens/emergency-ta.webp" alt="The helper page in Tamil" width={585} height={1200} sizes="340px" /><span className="ln-bar" aria-hidden><i><MoveHorizontal size={22} /></i></span><input type="range" min={0} max={100} value={v} onChange={(e) => setV(+e.target.value)} aria-label="Compare Tamil and English" /></div><div className="ln-ends" data-en><button type="button" lang="ta" onClick={() => setV(100)}>தமிழ்</button><button type="button" lang="en" onClick={() => setV(0)}>English</button></div></div>;
}
