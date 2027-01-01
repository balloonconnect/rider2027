"use client";
import { useShop } from "@/lib/store";
import { rupees } from "@/lib/util";
export default function Price() {
  const s = useShop(); if (!s || s === "failed") return <div className="card pad" style={{ minHeight: 86 }} aria-hidden />;
  return <div className="card pad stack tight">{s.open ? <><p className="title">{rupees(s.prices.plan)} for the first year</p><p className="muted">2 stickers with free delivery. Then {rupees(s.prices.renew)} a year.</p></> : <><p className="title">Orders open soon</p><p className="muted">You can set up your page now.</p></>}</div>;
}
