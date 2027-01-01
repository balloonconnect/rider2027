"use client";
import Link from "next/link";
import { useShop } from "@/lib/store";
import { rupees } from "@/lib/util";
export function Promo() { const s = useShop(); return s && s !== "failed" && s.promo ? <p className="lp-promo">{s.promo}</p> : null; }
export function HeroPrice() { const s = useShop(); return <p className="lp-from">{s && s !== "failed" ? (s.open ? `${rupees(s.prices.plan)} for the first year, with 2 stickers and free delivery` : "Orders open soon. You can set up your page today.") : "\u00a0"}</p>; }
export default function Price() {
  const s = useShop(); const ok = s && s !== "failed" ? s : null;
  return <div className="lp-price"><div className="stack tight"><p className="big">{!ok ? "\u00a0" : ok.open ? rupees(ok.prices.plan) : "Opening soon"}</p><p>{!ok ? "\u00a0" : ok.open ? `for the first year, then ${rupees(ok.prices.renew)} a year` : "Set up your page now and order when we open."}</p></div><Link className="btn" href="/buy">{ok && !ok.open ? "Set up my page" : "Buy my stickers"}</Link>{ok?.open && <p className="small">Extra stickers from {rupees(Math.min(ok.prices.helmet, ok.prices.bike, ok.prices.car))} each. Pay by UPI. Free delivery in India.</p>}</div>;
}
