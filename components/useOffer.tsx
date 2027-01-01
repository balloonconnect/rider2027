"use client";
import { Tag } from "lucide-react";
import { useState } from "react";
import { db } from "@/lib/db";
import type { Shop } from "@/lib/data";
import { best, cut, type Offer } from "@/lib/offers";
import { rupees, showDate } from "@/lib/util";
import { Field } from "./ui";
/** Works out the price after the best offer, and lets the customer type an offer code. */
export function useOffer(shop: Shop | null, kind: string, full: number) {
  const [open, setOpen] = useState(false); const [v, setV] = useState(""); const [hit, setHit] = useState<(Offer & { code: string }) | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const auto = best(shop?.offers, kind, full); const mine = hit && hit.applies.includes(kind) ? hit : null; const use = mine && (!auto || cut(mine, full) >= cut(auto, full)) ? mine : auto; const off = use && full > 0 ? cut(use, full) : 0;
  const apply = async () => { const c = v.trim().toUpperCase(); if (!c) return setErr("Type your offer code."); setBusy(true); setErr(""); try { const x = await db.checkOffer(c, kind); if ("error" in x) setErr(x.error === "busy" ? "Too many tries. Wait 10 minutes." : "This code does not work for this order."); else { setHit({ ...x, code: c }); setOpen(false); } } catch { setErr("Check your internet and try again."); } setBusy(false); };
  const box = full > 0 && <div className="stack" style={{ gap: 8 }}>{off > 0 && <div className="offerline"><Tag size={20} aria-hidden /><span className="t"><span className="strong">{use!.title}</span><span className="small">{`You save ${rupees(off)}`}{use!.ends && `, until ${showDate(use!.ends)}`}</span></span><s>{rupees(full)}</s></div>}
    {open ? <div className="stack" style={{ gap: 8 }}><Field label="Offer code" value={v} onChange={(x) => { setV(x.toUpperCase().replace(/\s/g, "")); setErr(""); }} error={err} max={20} autoComplete="off" /><div className="btnrow"><button type="button" className="btn mini" disabled={busy} onClick={apply}>{busy ? "Checking..." : "Use this code"}</button><button type="button" className="btn mini plain" onClick={() => { setOpen(false); setErr(""); }}>Cancel</button></div></div>
      : <button type="button" className="linkbtn" onClick={() => setOpen(true)}>{mine ? "Change offer code" : "I have an offer code"}</button>}</div>;
  return { total: full - off, off, code: mine?.code || "", box };
}
