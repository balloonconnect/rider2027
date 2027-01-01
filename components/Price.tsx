"use client";
import Link from "next/link";
import { best, cut } from "@/lib/offers";
import { useShop } from "@/lib/store";
import { rupees, showDate } from "@/lib/util";
const first = (s: NonNullable<Exclude<ReturnType<typeof useShop>, "failed">>) => { const o = best(s.offers, "plan", s.prices.plan); return { o, now: o ? s.prices.plan - cut(o, s.prices.plan) : s.prices.plan }; };
export function Promo() { const s = useShop(); if (!s || s === "failed") return null; const { o, now } = first(s); const t = s.promo || (o && s.open ? `${o.title}: first year for ${rupees(now)}` : ""); return t ? <p className="lp-promo">{t}</p> : null; }
export function HeroPrice() { const s = useShop(); return <p className="lp-from">{s && s !== "failed" ? (s.open ? `${rupees(first(s).now)} for the first year, with 2 stickers and free delivery` : "Orders open soon. You can set up your page today.") : "\u00a0"}</p>; }
export default function Price() {
  const s = useShop(); const ok = s && s !== "failed" ? s : null; const f = ok?.open ? first(ok) : null;
  return <div className="lp-price"><div className="stack tight"><p className="big">{!ok ? "\u00a0" : f ? rupees(f.now) : "Opening soon"}{f?.o && <> <s>{rupees(ok!.prices.plan)}</s></>}</p>{f?.o && <p className="strong">{f.o.title}{f.o.ends && `, until ${showDate(f.o.ends)}`}</p>}<p>{!ok ? "\u00a0" : ok.open ? `for the first year, then ${rupees(ok.prices.renew)} a year` : "Set up your page now and order when we open."}</p></div><Link className="btn" href="/buy">{ok && !ok.open ? "Set up my page" : "Buy my stickers"}</Link>{ok?.open && <p className="small">{`Extra stickers from ${rupees(Math.min(ok.prices.helmet, ok.prices.bike, ok.prices.car))} each. Pay by UPI.`}</p>}</div>;
}
