"use client";
import { Car, FileText, Hand, HeartPulse, Link2, Lock, Mail, MapPin, MessageCircle, Phone as PhoneIcon, Pill, Send, ShieldCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { publicView, SAMPLE, SAMPLE_CODE, type PublicRider } from "@/lib/data";
import { makeT, type Lang } from "@/lib/i18n";
import { rpc } from "@/lib/db";
import { useStore } from "@/lib/store";
import { handle, safeLink, showDate, showMobile, wa } from "@/lib/util";
import { Avatar, Choice, Field, Modal, Phone, Plate, Row, Top } from "./ui";

type Place = { url: string; lat: string; lng: string; acc: number };
type View = "main" | "help" | "message" | "docs";

export default function Emergency({ code }: { code: string }) {
  const { ready, rider } = useStore();
  const [r, setR] = useState<PublicRider | null | undefined>(undefined); const [lost, setLost] = useState(false); const [again, setAgain] = useState(0);
  const [view, setView] = useState<View>("main"); const [lang, setLang] = useState<Lang>("en");
  const [place, setPlace] = useState<Place | null>(null); const [locState, setLocState] = useState<"idle" | "busy" | "no">("idle");
  const [sample, setSample] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (rider && rider.code === code) return setR(publicView(rider)); if (code === SAMPLE_CODE) return setR(publicView(SAMPLE));
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return setR(null);
    let on = true; setLost(false); setR(undefined);
    rpc<PublicRider | null>("rs_public", { c: code }).then((x) => { if (!on) return; setR(x && { ...x, photo: x.photo || undefined }); if (x) rpc("rs_scan", { c: code, what: "open" }).catch(() => {}); }).catch(() => { if (on) setLost(true); });
    return () => { on = false; };
  }, [ready, rider, code, again]);
  useEffect(() => { if (navigator.language?.startsWith("ta")) setLang("ta"); }, []);
  /** Notes that the sticker was used. Nothing about the person who scanned is kept. */
  const note = (what: string) => { if (rider?.code !== code && code !== SAMPLE_CODE) rpc("rs_scan", { c: code, what }).catch(() => {}); };
  useEffect(() => { window.scrollTo(0, 0); }, [view]);

  const locate = useCallback(() => new Promise<Place | null>((ok) => {
    if (!navigator.geolocation) { setLocState("no"); return ok(null); }
    setLocState("busy");
    navigator.geolocation.getCurrentPosition((p) => {
      const lat = p.coords.latitude.toFixed(5), lng = p.coords.longitude.toFixed(5);
      const x = { lat, lng, url: `https://maps.google.com/?q=${lat},${lng}`, acc: Math.max(5, Math.round(p.coords.accuracy)) }; setPlace(x); setLocState("idle"); ok(x);
    }, () => { setLocState("no"); ok(null); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  }), []);

  if (r === undefined) return <Waiting lost={lost} again={() => setAgain((x) => x + 1)} />;
  if (r === null) return <NotFound code={code} />;

  const isSample = code === SAMPLE_CODE;
  const t = makeT(lang); const n = r.first; const first = r.contacts[0];
  // The sample page must never start a real call or message.
  const guard = (what: string) => (e: React.MouseEvent) => { if (isSample) { e.preventDefault(); setSample(what); } };
  const Tel = ({ num, cls, children, what, onGo }: { num: string; cls: string; children: React.ReactNode; what: string; onGo?: () => void }) =>
    <a className={cls} href={isSample ? "#" : "tel:" + num} onClick={(e) => { guard(what)(e); note(num === "112" ? "112" : "family"); onGo?.(); }}>{children}</a>;
  const sendLocation = async () => { note("location");
    const w = !isSample && first ? window.open("", "_blank") : null; const p = place || (await locate());
    if (isSample) return setSample("send your location to the family on WhatsApp");
    const msg = `${r.first} may be hurt. I scanned the RideSafe sticker on ${r.plate}.` + (p ? ` We are here: ${p.url}` : " Please call me."); const u = first ? wa(first.mobile, msg) : ""; if (w && u) w.location.href = u; else if (u) location.href = u;
  };
  const help = () => { note("help"); setView("help"); if (!place) locate(); };
  const top = <>{isSample && <div className="banner">Sample page. Nothing here makes a real call.</div>}</>;
  const modal = sample && <Modal title="This is a sample" onClose={() => setSample("")}><p>On a real sticker, this would {sample}.</p><button className="btn" autoFocus onClick={() => setSample("")}>OK</button></Modal>;
  const wrap = (x: React.ReactNode) => <Phone theme={r.theme} night lang={lang}>{top}{x}{modal}</Phone>;

  if (view === "message") return wrap(<Message r={r} onBack={() => setView("main")} guard={guard} />);
  if (view === "docs") return wrap(<Docs r={r} onBack={() => setView("main")} guard={guard} />);
  if (view === "help") return wrap(<>
    <Top title={t("helping", { n })} onBack={() => setView("main")} />
    <main className="body">
      <section className="dark stack"><p className="small" style={{ color: "var(--on-dark-muted)" }}>{t("read")}</p>
        <p className="title">{t("oneHurt")} {r.vehicle.split(",")[0]}, {r.plate}. {place ? `${place.lat}, ${place.lng}.` : locState === "busy" ? "" : t("noLoc")}</p>
        <p className="small" style={{ color: "var(--on-dark-muted)" }}>{place ? t("within", { m: place.acc }) : locState === "busy" ? t("getting") : ""}</p></section>
      <section className="stack"><h2>{t("todo")}</h2>
        <Tel num="112" cls="btn sos" what="call 112"><PhoneIcon size={22} aria-hidden /> 1. {t("s1")}</Tel>
        {first && <><h2 style={{ marginTop: 8 }}>2. {t("s2")}</h2><p className="small muted">{t("next")}</p><div className="card">{r.contacts.map((c, i) => <ContactRow key={i} c={c} call={t("call")} Tel={Tel} />)}</div>
          <button className="btn quiet" onClick={sendLocation} disabled={locState === "busy"}><MapPin size={22} aria-hidden /> 3. {t("s3")}</button></>}</section>
      <section className="stack"><h2>{t("until")}</h2><div className="card"><Row icon={Hand} title={t("c1")} note={t("c1d")} /><Row icon={ShieldCheck} title={t("c2")} note={t("c2d")} /><Row icon={HeartPulse} title={t("c3")} note={t("c3d")} /></div></section>
      <div className="panel good"><ShieldCheck aria-hidden /><p><b>{t("safe")}</b><br />{t("safeD")}</p></div>
    </main></>);

  return wrap(<>
    <Top title="RideSafe" end={<select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as Lang)} style={{ minHeight: 44, borderRadius: 99, border: 0, padding: "0 12px", background: "var(--surface)", fontWeight: 500 }}><option value="en">English</option><option value="ta">தமிழ்</option></select>} />
    <main className="body">
      {r.stolen && <div className="panel sos"><TriangleAlert aria-hidden /><p><b>This vehicle is reported stolen.</b><br />Please call the police on 112, then the owner.</p></div>}
      {r.stopped && <div className="panel amber"><TriangleAlert aria-hidden /><p>The owner has stopped this sticker. Call 112 if someone is hurt.</p></div>}
      <section className="stack"><Plate n={r.plate} big /><div style={{ display: "flex", gap: 16, alignItems: "center" }}><Avatar src={r.photo} name={r.name} /><div><p className="title">{r.name}</p><p className="muted">{r.vehicle}</p>{r.area && <p className="small muted">{r.area}</p>}</div></div></section>
      <section className="sos-panel"><div><h1>{t("hurt", { n })}</h1><p style={{ marginTop: 4 }}>{t("callFirst")}</p></div>
        <div className="stack"><Tel num="112" cls="btn onsos" what="call 112" onGo={() => setTimeout(help, 400)}><PhoneIcon size={22} aria-hidden /> {t("call112")}</Tel>
          {first && <Tel num={first.mobile} cls="btn outsos" what={`call ${first.name}`}><PhoneIcon size={22} aria-hidden /> {t("callP", { p: first.name.split(" ")[0] })}</Tel>}</div>
        <button className="btn link" onClick={help}><MapPin size={20} aria-hidden /> {t("todo")}</button></section>
      {(r.blood || r.allergies || r.medicines || r.conditions) && <section className="stack"><h2>{t("medic")}</h2><div className="card">
        {r.blood && <div className="row"><span className="blood">{r.blood}</span><span className="strong">{t("blood")}</span></div>}
        {r.allergies && <Row icon={TriangleAlert} tone="var(--sos-text)" title={t("allergic", { x: r.allergies })} note={t("allergyNote")} />}
        {r.medicines && <Row icon={Pill} title={t("medicines")} note={r.medicines} />}{r.conditions && <Row icon={HeartPulse} title={t("conditions")} note={r.conditions} />}</div></section>}
      {r.health?.company && <section className="stack"><h2>{t("health")}</h2><div className="card">{([["company", r.health.company], ["policy", r.health.policy], ["holder", r.health.holder], ["valid", showDate(r.health.ends)], ["cover", r.health.cover && "₹" + r.health.cover]] as const).filter((x) => x[1]).map(([k, v]) => <div className="row" key={k} style={{ minHeight: 0 }}><span className="t"><span className="small muted">{t(k)}</span><span className="strong">{v}</span></span></div>)}
        {r.health.helpline && <a className="row" href={isSample ? "#" : "tel:" + r.health.helpline.replace(/\s/g, "")} onClick={guard("call the insurance helpline")}><PhoneIcon color="var(--act)" aria-hidden /><span className="t"><span className="strong">{t("helpline")}</span><span className="small muted">{r.health.helpline}</span></span></a>}</div></section>}
      {first && <section className="stack"><h2>{t("family")}</h2><div className="card">{r.contacts.map((c, i) => <ContactRow key={i} c={c} call={t("call")} Tel={Tel} />)}</div></section>}
      {(r.canMessage || r.showMobile || r.instagram || r.facebook || r.email || r.link) && <section className="stack"><h2>{t("contact", { n })}</h2><div className="card">
        {r.canMessage && <Row icon={MessageCircle} title={t("message")} note={t("messageD")} onClick={() => { note("message"); setView("message"); }} />}
        {r.showMobile && r.mobile && <a className="row" href={isSample ? "#" : "tel:" + r.mobile} onClick={guard("call " + n)}><PhoneIcon color="var(--act)" aria-hidden /><span className="t"><span className="strong">{t("callOwner", { n })}</span><span className="small muted">{showMobile(r.mobile)}</span></span></a>}
        {r.email && <Row icon={Mail} title={t("email", { n })} note={r.email} href={"mailto:" + r.email} />}
        {([["Instagram", r.instagram, "https://instagram.com/"], ["Facebook", r.facebook, "https://facebook.com/"]] as const).map(([l, h, u]) => handle(h) && <a className="row" key={l} href={isSample ? "#" : u + encodeURIComponent(handle(h))} target={isSample ? undefined : "_blank"} rel="noopener noreferrer" onClick={guard("open " + l)}><Link2 color="var(--act)" aria-hidden /><span className="t"><span className="strong">{l}</span><span className="small muted">{handle(h)}</span></span></a>)}
        {safeLink(r.link) && <Row icon={Link2} title="Website" note={r.link} href={safeLink(r.link)} />}</div></section>}
      <section className="stack"><h2>{t("vehicle")}</h2><div className="card"><Row icon={Car} title={r.vehicle || r.plate} note={r.plate} />{r.insuranceEnds && <Row icon={ShieldCheck} title={t("insured", { d: showDate(r.insuranceEnds) })} note={t("insuredD")} />}{r.canMessage && <Row icon={Lock} title={t("docs")} note={t("docsD")} onClick={() => { note("docs"); setView("docs"); }} />}</div></section>
      <p className="small muted center">{r.ended ? t("ended") : t("foot", { n })}</p>
    </main></>);
}

type TelC = (p: { num: string; cls: string; children: React.ReactNode; what: string }) => React.ReactNode;
function ContactRow({ c, call, Tel }: { c: PublicRider["contacts"][number]; call: string; Tel: TelC }) {
  return <div className="row"><span className="t"><span className="strong">{c.name}</span><span className="small muted">{c.relation}</span></span>{Tel({ num: c.mobile, cls: "callbtn", what: "call " + c.name, children: <><PhoneIcon size={20} aria-hidden /> {call}<span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}> {c.name}</span></> })}</div>;
}

type Guard = (what: string) => (e: React.MouseEvent) => void;
function Message({ r, onBack, guard }: { r: PublicRider; onBack: () => void; guard: Guard }) {
  const list = ["It is blocking the way", "Lights are left on", "It has fallen or is damaged", "I found this vehicle"]; const [i, setI] = useState(0); const [note, setNote] = useState("");
  const text = `RideSafe: about your vehicle ${r.plate}. ${list[i]}.${note.trim() ? " " + note.trim() : ""}`;
  return <><Top title="Message the owner" onBack={onBack} /><main className="body"><div><Plate n={r.plate} /></div>
    <div className="stack" role="radiogroup" aria-label="What is wrong?"><h2>What&apos;s wrong?</h2>{list.map((x, k) => <Choice key={x} on={k === i} title={x} onClick={() => setI(k)} />)}</div>
    <Field label="Add a note (optional)" value={note} onChange={setNote} placeholder="For example, blocking the hospital gate" />
    <div className="foot"><a className="btn" href={wa(r.mobile, text)} target="_blank" rel="noopener noreferrer" onClick={guard("open WhatsApp with this message for the owner")}><Send size={20} aria-hidden /> Send on WhatsApp</a>
      <a className="btn quiet" href={`sms:+91${r.mobile}?body=${encodeURIComponent(text)}`} onClick={guard("open a text message for the owner")}>Send as SMS</a><p className="small muted center">The owner will see your number.</p></div></main></>;
}
function Docs({ r, onBack, guard }: { r: PublicRider; onBack: () => void; guard: Guard }) {
  const w = ["Police", "Hospital", "Someone else"]; const [i, setI] = useState(0); const [name, setName] = useState(""); const [place, setPlace] = useState("");
  const text = `RideSafe: ${name.trim() || "Someone"} (${w[i]}${place.trim() ? ", " + place.trim() : ""}) asks to see the papers for ${r.plate}. Reply only if you are sure who they are.`;
  return <><Top title="Documents" onBack={onBack} /><main className="body"><div className="stack tight"><h1>Ask to see the papers</h1><p className="muted">{r.first} gets your request and decides.</p></div>
    <div className="stack" role="radiogroup" aria-label="Who are you?"><h2>Who are you?</h2>{w.map((x, k) => <Choice key={x} on={k === i} title={x} onClick={() => setI(k)} />)}</div>
    <div className="stack wide"><Field label="Your name" value={name} onChange={setName} autoComplete="name" /><Field label={i === 0 ? "Station and badge number" : i === 1 ? "Hospital" : "Reason"} value={place} onChange={setPlace} /></div>
    <div className="foot"><a className="btn" aria-disabled={!name.trim()} style={name.trim() ? {} : { opacity: 0.5, pointerEvents: "none" }} tabIndex={name.trim() ? 0 : -1} href={wa(r.mobile, text)} target="_blank" rel="noopener noreferrer" onClick={guard("send this request to the owner on WhatsApp")}><FileText size={20} aria-hidden /> Send request</a></div></main></>;
}
/** Call 112 works at once, even before the page loads or without internet. */
function Waiting({ lost, again }: { lost: boolean; again: () => void }) {
  return <Phone night><Top title="RideSafe" /><main className="body"><div className="stack tight" role="status"><h1>{lost ? "No connection" : "Opening..."}</h1><p className="muted">{lost ? "We could not load this rider's page. Calling 112 still works." : "Finding this rider."}</p></div>
    <div className="stack"><a className="btn sos" href="tel:112"><PhoneIcon size={22} aria-hidden /> Someone hurt? Call 112</a>{lost && <button className="btn quiet" onClick={again}>Try again</button>}</div></main></Phone>;
}
function NotFound({ code }: { code: string }) {
  return <Phone night><Top title="RideSafe" /><main className="body"><div className="stack tight"><h1>This sticker is not set up</h1><p className="muted">No rider uses code {code.slice(0, 12)}. It may have been replaced or deleted.</p></div>
    <div className="stack"><a className="btn sos" href="tel:112"><PhoneIcon size={22} aria-hidden /> Someone hurt? Call 112</a><Link className="btn quiet" href="/find">Check the code again</Link></div>
    <div className="card"><Row icon={PhoneIcon} title="You can still get help" note="112 works without RideSafe" /><Row icon={ShieldCheck} title="Look for an ID or phone" note="Many phones show emergency contacts when locked" /></div></main></Phone>;
}
