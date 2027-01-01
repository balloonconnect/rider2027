"use client";
import Link from "next/link";
import { best, cut, lasts, stickersIn } from "@/lib/offers";
import { useShop } from "@/lib/store";
import { money, rupees, showDate } from "@/lib/util";
type Ready = NonNullable<Exclude<ReturnType<typeof useShop>, "failed">>;
const now = (s: Ready, price: number) => { const o = best(s.offers, "plan", price); return o ? price - cut(o, price) : price; };
const low = (s: Ready) => Math.min(...s.plans.map((p) => now(s, p.price)));
const paid = (s: Ready) => Math.min(...(s.plans.some((p) => p.price) ? s.plans.filter((p) => p.price) : s.plans).map((p) => p.price));
export function Promo() { const s = useShop(); if (!s || s === "failed") return null; const o = s.open && best(s.offers, "plan", paid(s)); const t = s.promo || (o ? `${o.title}: plans from ${money(now(s, paid(s)))}` : ""); return t ? <p className="lp-promo">{t}</p> : null; }
export function HeroPrice() { const s = useShop(); return <p className="lp-from">{s && s !== "failed" ? (s.open ? (s.plans.length > 1 ? (low(s) ? `Plans from ${rupees(low(s))}, with free delivery` : `Start free, or choose a plan from ${rupees(Math.min(...s.plans.map((p) => now(s, p.price)).filter((n) => n)))}`) : `${rupees(low(s))} for ${lasts(s.plans[0].months)}, with free delivery`) : "Orders open soon. You can set up your page today.") : "\u00a0"}</p>; }
export default function Price() {
  const s = useShop(); const ok = s && s !== "failed" ? s : null;
  if (!ok || !ok.open) return <div className="lp-price"><p className="big">{ok ? "Opening soon" : "\u00a0"}</p><p>{ok ? "Set up your page now and order when we open." : "\u00a0"}</p><Link className="btn" href="/buy">{ok ? "Set up my page" : "Buy my stickers"}</Link></div>;
  const o = best(ok.offers, "plan", paid(ok));
  return <div className="stack wide"><div className="lp-plans">{ok.plans.map((p) => { const n = now(ok, p.price); const a = stickersIn(p, "bike"), b = stickersIn(p, "car"); return <div className={"lp-price" + (p.best && ok.plans.length > 1 ? " best" : "")} key={p.id}><div className="split"><h3>{p.name}</h3>{p.best && ok.plans.length > 1 && <span className="chip amber">Most popular</span>}</div><p className="big">{money(n)}{n < p.price && <> <s>{rupees(p.price)}</s></>}</p><p>{p.renew ? `for ${lasts(p.months)}, then ${rupees(p.renew)} to renew` : `for ${lasts(p.months)}, free to renew`}</p><dl className="facts">{a && <><dt>Bike</dt><dd>{a}</dd></>}{b && <><dt>Car</dt><dd>{b}</dd></>}{!a && !b && <><dt>Stickers</dt><dd>Buy separately</dd></>}<dt>Extra vehicle</dt><dd>{`${rupees(ok.prices.vehicle ?? 249)} each`}</dd></dl>{p.note && <p>{p.note}</p>}<Link className="btn" href={"/buy?plan=" + p.id}>{ok.plans.length > 1 ? `Choose ${p.name}` : "Buy my stickers"}</Link></div>; })}</div>{o && <p className="strong">{o.title}{o.ends && `, until ${showDate(o.ends)}`}</p>}<p className="small">{`Extra stickers from ${rupees(Math.min(ok.prices.helmet, ok.prices.bike, ok.prices.car))} each. Pay by UPI.`}</p></div>;
}
