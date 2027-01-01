import { Check } from "lucide-react";
import Link from "next/link";
import { Phone, Sticker, Top } from "@/components/ui";
import Price from "@/components/Price";
import { FEATURES, SAMPLE_CODE } from "@/lib/data";
const QA = [["Can strangers see my phone number?", "You decide. You can hide it at any time."], ["What if I do not renew?", "Call 112, family and medical details keep working."], ["Does it detect a crash?", "No. It helps the person who finds you."], ["Is it for cars too?", "Yes. There is a sticker for the windscreen."]];
const HOST = process.env.VERCEL_PROJECT_PRODUCTION_URL || "ridesafe.com";
export default function Home() {
  return <Phone><Top title="RideSafe" end={<Link className="btn quiet mini" href="/app">My account</Link>} /><main className="body">
    <div className="stack"><h1>One scan calls your family</h1><p className="muted">A sticker for your helmet, bike and car. Anyone can scan it. No app needed.</p></div>
    <Sticker words="Rider hurt?" url={`https://${HOST}/${SAMPLE_CODE}`} link={`${HOST}/${SAMPLE_CODE}`} />
    <div className="stack"><Link className="btn" href="/start">Get my stickers</Link><Link className="btn quiet" href={"/s/" + SAMPLE_CODE}>See a sample page</Link></div>
    <section className="stack"><h2>How it works</h2><div className="card">{[["Add your details", "Family contacts, blood group and insurance"], ["Stick it on", "Helmet, bike or car windscreen"], ["Someone scans it", "They can call 112 and your family in two taps"]].map(([a, b], i) => <div className="row" key={a}><span className="num">{i + 1}</span><span className="t"><span className="strong">{a}</span><span className="small muted">{b}</span></span></div>)}</div></section>
    <section className="stack"><h2>One plan, every feature</h2><Price />
      <div className="card">{FEATURES.map(([a, b]) => <div className="row" key={a}><Check color="var(--good-text)" aria-hidden /><span className="t"><span className="strong">{a}</span><span className="small muted">{b}</span></span></div>)}</div></section>
    <section className="stack"><h2>Questions</h2><div className="card">{QA.map(([a, b]) => <div className="row" key={a}><span className="t"><span className="strong">{a}</span><span className="muted">{b}</span></span></div>)}</div></section>
    <Link className="btn" href="/start">Get my stickers</Link>
    <p className="small muted center"><Link href="/find" style={{ textDecoration: "underline" }}>Found a sticker? Type its code</Link></p>
    <p className="small muted center" style={{ display: "flex", gap: 20, justifyContent: "center" }}><Link href="/privacy" style={{ textDecoration: "underline" }}>Privacy</Link><Link href="/terms" style={{ textDecoration: "underline" }}>Terms and refunds</Link></p>
  </main></Phone>;
}
