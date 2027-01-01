"use client";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { VehicleBar } from "./Vehicles";
import { planOver, type Rider } from "@/lib/data";
import { useShop, useStore } from "@/lib/store";
import { mobile10, wa } from "@/lib/util";
import { Field, Nav, Phone, Pin, SideNav, Top } from "./ui";

function Login() {
  const { login, openSample } = useStore(); const shop = useShop(); const [m, setM] = useState(""); const [pin, setPin] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [forgot, setForgot] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); const n = mobile10(m); if (!n) return setErr("Type your 10-digit mobile number."); if (!/^\d{6}$/.test(pin)) return setErr("Your PIN has 6 digits."); setBusy(true); setErr("");
    try { const x = await login(n, pin); if (x) { setErr(x === "wrong" ? "That mobile number and PIN do not match." : "Too many wrong tries. Wait 15 minutes, then try again."); setBusy(false); } } catch { setErr("No connection. Check your internet and try again."); setBusy(false); }
  };
  const help = shop && shop !== "failed" && shop.whatsapp;
  return <Phone night wide><Top title="RideSafe" back="/" /><main className="body doors">
    <section className="card pad stack wide"><div className="stack tight"><h1>Owner login</h1><p className="muted">For bike and car owners who already have RideSafe.</p></div>
      <form className="stack wide" onSubmit={go}><Field label="Mobile number" value={m} onChange={(v) => { setM(v); setErr(""); }} inputMode="tel" autoComplete="username" max={16} /><Pin label="6-digit PIN" value={pin} onChange={(v) => { setPin(v); setErr(""); }} />{err && <p className="panel sos" role="alert">{err}</p>}<button className="btn" disabled={busy}>{busy ? "Opening..." : "Log in"}</button></form>
      {forgot ? <div className="panel act"><p>{help ? "Send us a WhatsApp message from your own number. We will check it is you and set a new PIN." : "Contact RideSafe from your own number. We will check it is you and set a new PIN."}{help && <><br /><a className="textbtn" href={wa(help, "I forgot my RideSafe PIN. Please help me set a new one.")} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden /> Open WhatsApp</a></>}</p></div> : <button className="textbtn" onClick={() => setForgot(true)}>I forgot my PIN</button>}</section>
    <section className="newuser stack wide"><div className="stack tight"><h2 className="title">New to RideSafe?</h2><p>Add your details, choose your stickers and pay by UPI. It takes about 5 minutes.</p></div><Link className="btn" href="/buy">Buy my stickers</Link><button className="btn clear" onClick={openSample}>Look around with a sample</button></section></main></Phone>;
}
/** Owner screens. Shows the login when nobody is logged in on this phone. */
export function Biker({ title, back, nav, cols, end, children }: { title: string; back?: string; nav?: boolean; cols?: boolean; end?: React.ReactNode; children: (r: Rider, set: (p: Partial<Rider>) => void) => React.ReactNode }) {
  const { ready, rider, setRider, full, sample, online, saving, sync, problem, switchTo } = useStore(); const path = usePathname();
  // An alert opens the vehicle it is about.
  useEffect(() => { const v = new URLSearchParams(location.search).get("v"); if (ready && rider && v && v !== rider.vehicleId && rider.vehicles?.some((x) => x.id === v)) switchTo(v).then(() => history.replaceState(null, "", path)).catch(() => {}); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ready) return <Phone night><div className="body center muted" role="status">Opening...</div></Phone>;
  if (!rider) return <Login />;
  const used = problem === "mobile_used";
  return <Phone theme={rider.theme} night wide side={<SideNav name={rider.name} />}>{sample && <div className="banner">Sample account. Changes are not saved online.</div>}{full && <div className="panel sos" role="alert">This phone&apos;s storage is full, so your last change was not saved here. Try a smaller photo.</div>}
    <Top title={title} back={back} end={end} />{!sample && !online && !saving && <div className="body" style={{ flex: "none", paddingBottom: 12 }}><div className="panel amber" role="status" style={{ flexDirection: "column" }}><p><b>{used ? "This mobile number already has another account." : "Your last change is not saved online."}</b><br />{used ? "Change your mobile number in My profile, then it will save." : "People who scan still see the older details."}</p>{used ? <Link className="btn mini" href="/owner/edit?part=about">My profile</Link> : <button className="btn mini" onClick={sync}>Try again</button>}</div></div>}
    {!sample && path !== "/owner/vehicles" && <VehicleBar r={rider} />}
    {rider.pending && !sample && !/\/owner\/(plan|orders|vehicles)?$/.test(path) && <div className="body" style={{ flex: "none", paddingBottom: 12 }}><div className="panel amber" role="status" style={{ flexDirection: "column" }}><p><b>Waiting for payment.</b><br />People who scan see only Call 112 until we confirm your payment.</p><Link className="btn mini" href="/owner/orders">See my order</Link></div></div>}
    {planOver(rider) && !rider.pending && !/\/owner\/(plan|orders)/.test(path) && <div className="body" style={{ flex: "none", paddingBottom: 12 }}><div className="panel sos" role="status" style={{ flexDirection: "column" }}><p><b>{rider.planOff ? "Your plan is not active." : "Your plan is over."}</b><br />Documents, messages and contact links are off. Call 112, family and medical details still work.</p><Link className="btn mini" href="/owner/plan">Buy a package</Link></div></div>}
    <main key={rider.vehicleId} className={"body" + (cols ? " cols2" : "")}>{children(rider, setRider)}</main>{nav && <Nav />}</Phone>;
}
