"use client";
import { ArrowLeft, Printer } from "lucide-react";
import { useState } from "react";
import type { AdminOrder } from "@/lib/admin";
import { commonQR } from "@/lib/data";
import { Field, RealSticker } from "./ui";
const TA = (w: string) => /[\u0B80-\u0BFF]/.test(w);
/** Real-size stickers on A4. All sizes are in mm, so print at 100%. */
export default function PrintSheet({ o, close }: { o: AdminOrder; close: () => void }) {
  const [navy, setNavy] = useState(o.colour === "navy"); const host = location.host; const url = commonQR(host); const link = host; const blank = !o.code; const [qty, setQty] = useState<Record<string, number>>(blank ? { helmet: 4, bike: 2, car: 2, small: 0 } : o.qty); const ta = TA(o.words || "");
  const words = (k: string) => k === "bike" ? (ta ? "என்னை அழைக்க" : "Need me?") : o.words || (k === "car" ? "In your way?" : "Rider hurt?");
  const list = Object.entries(qty).flatMap(([k, n]) => Array.from({ length: k === "small" ? n * 5 : n }, () => k));
  return <div className="printpage"><div className="printbar noprint"><button className="btn mini plain" onClick={close}><ArrowLeft size={18} aria-hidden /> Back</button><div className="grid2" style={{ width: 200 }}>{[false, true].map((x) => <button key={String(x)} className="pick" aria-pressed={navy === x} onClick={() => setNavy(x)}>{x ? "Navy" : "Amber"}</button>)}</div><button className="btn mini" onClick={() => print()}><Printer size={18} aria-hidden /> Print</button></div>
    <p className="noprint small" style={{ padding: "0 16px" }}>Print on waterproof vinyl at 100% size (not “Fit to page”), with background colours on. Every sticker has the same QR. Scan one before you post them.{blank && " Helmet stickers have a white box: write the number plate there with a permanent marker."}</p>
    {blank && <div className="noprint fields" style={{ padding: 16, maxWidth: 640, gridTemplateColumns: "repeat(4,minmax(0,1fr))" }}>{([["helmet", "Helmet"], ["bike", "Bike"], ["car", "Car"], ["small", "Small, sets of 5"]] as const).map(([k, l]) => <Field key={k} label={l} value={String(qty[k])} onChange={(v) => setQty({ ...qty, [k]: Math.min(60, Number(v.replace(/\D/g, "")) || 0) })} inputMode="numeric" max={2} />)}</div>}
    <div className="sheetscroll"><div className="a4"><p style={{ fontSize: "3mm", lineHeight: "4mm", width: "100%" }}>{[o.id, o.name, o.plate].filter(Boolean).join(", ")}. This line should be 50 mm long: <span style={{ display: "inline-block", width: "50mm", borderBottom: "0.3mm solid #000" }} /></p>
      {list.map((k, i) => <RealSticker key={i} kind={k} url={url} link={link} words={words(k)} navy={navy} plate={o.plate} />)}</div></div></div>;
}
