"use client";
import { ArrowLeft, Printer } from "lucide-react";
import { useState } from "react";
import type { AdminOrder } from "@/lib/admin";
import { QR } from "./ui";
const TA = (w: string) => /[\u0B80-\u0BFF]/.test(w);
/** Real-size stickers on A4. All sizes are in mm, so print at 100%. */
export default function PrintSheet({ o, close }: { o: AdminOrder; close: () => void }) {
  const [navy, setNavy] = useState(o.colour === "navy"); const host = location.host; const url = `HTTPS://${host.toUpperCase()}/${o.code}`; const link = `${host}/${o.code}`; const ta = TA(o.words || ""); const scan = ta ? "ஸ்கேன் செய்க" : "Scan me";
  const words = (k: string) => k === "bike" ? (ta ? "என்னை அழைக்க" : "Need me?") : o.words || (k === "car" ? "In your way?" : "Rider hurt?");
  const list = Object.entries(o.qty).flatMap(([k, n]) => Array.from({ length: k === "small" ? n * 5 : n }, () => k));
  return <div className="printpage"><div className="printbar noprint"><button className="btn mini plain" onClick={close}><ArrowLeft size={18} aria-hidden /> Back</button><div className="grid2" style={{ width: 200 }}>{[false, true].map((x) => <button key={String(x)} className="pick" aria-pressed={navy === x} onClick={() => setNavy(x)}>{x ? "Navy" : "Amber"}</button>)}</div><button className="btn mini" onClick={() => print()}><Printer size={18} aria-hidden /> Print</button></div>
    <p className="noprint small" style={{ padding: "0 16px" }}>Print on waterproof vinyl at 100% size (not “Fit to page”), with background colours on. Scan one sticker before you post them.</p>
    <div className="sheetscroll"><div className="a4"><p style={{ fontSize: "3mm", lineHeight: "4mm", width: "100%" }}>{o.id}, {o.name}, {o.plate}. This line should be 50 mm long: <span style={{ display: "inline-block", width: "50mm", borderBottom: "0.3mm solid #000" }} /></p>
      {list.map((k, i) => <div key={i} className={`st st-${k} ${navy ? "navy" : ""} ${ta ? "ta" : ""}`}><div className="sq"><QR value={url} /></div>{k !== "small" && <div className="sw"><b>{words(k)}</b><strong>{scan}</strong><span>{link}</span></div>}</div>)}</div></div></div>;
}
