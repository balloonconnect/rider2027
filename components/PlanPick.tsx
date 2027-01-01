"use client";
import type { Plan, Shop } from "@/lib/data";
import { best, cut, lasts, stickersIn } from "@/lib/offers";
import { money, rupees } from "@/lib/util";
/** One card for each plan. Every plan has every feature. */
export default function PlanPick({ shop, kind, renew, value, onChange }: { shop: Shop; kind: "bike" | "car"; renew?: boolean; value: string; onChange: (id: string) => void }) {
  return <div className="plans" role="radiogroup" aria-label="Choose a plan">{shop.plans.map((p) => { const full = renew ? p.renew : p.price; const o = best(shop.offers, renew ? "renew" : "plan", full); const on = p.id === value;
    return <button type="button" role="radio" aria-checked={on} className="plan" key={p.id} onClick={() => onChange(p.id)}><span className="split"><span className="strong">{p.name}</span>{p.best && <span className="chip amber">Most popular</span>}</span><span className="price">{money(o ? full - cut(o, full) : full)}{o && <> <s>{rupees(full)}</s></>}</span><span>{lasts(p.months)}</span>{!renew && stickersIn(p, kind) && <span className="small">{stickersIn(p, kind)}</span>}{!renew && <span className="small">{p.renew ? `Then ${rupees(p.renew)} to renew` : "Free to renew"}</span>}{p.note && <span className="small">{p.note}</span>}</button>; })}</div>;
}
