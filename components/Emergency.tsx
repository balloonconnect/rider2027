"use client";
import { BadgeCheck, Bike as BikeIcon, Car, ExternalLink, FileText, Fuel, Hand, HeartPulse, Hospital, Link2, Lock, Mail, MapPin, MessageCircle, Phone as PhoneIcon, Pill, RefreshCw, Send, Share2, ShieldCheck, Siren, TriangleAlert, Users, Volume2, Wrench } from "lucide-react";
import DocList from "./DocList";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { publicView, SAMPLE, SAMPLE_CODE, type DocKind, type PublicRider } from "@/lib/data";
import { makeT, type Lang } from "@/lib/i18n";
import { db } from "@/lib/db";
import { sessionId } from "@/lib/guard";
import { useStore } from "@/lib/store";
import { handle, safeLink, showDate, showMobile, smsTo, wa } from "@/lib/util";
import { AskDone, AskForm, type Asked } from "./AskForm";
import { Gateway } from "./Scan";
import { Attach, SendAll } from "./Share";
import { AskPapers } from "./Papers";
import { useLang } from "./Translate";
import { Avatar, Chip, Choice, Field, Modal, Phone, Plate, Row, Top } from "./ui";

type Place = { url: string; lat: string; lng: string; acc: number };
type LocState = "idle" | "busy" | "denied" | "weak";
type View = "main" | "help" | "message" | "docs" | "police" | "ask" | "asked";

/** This page must open even if an older account has a detail missing. */
/** Owners often type "No" when they have no allergy. */
const NONE = /^(no|none|nil|na|n\/a|nothing|no allerg(y|ies)|இல்லை)[.!]?$/i;
const whole = (x: PublicRider): PublicRider => { const y = { ...x, contacts: x.contacts || [], docs: x.docs || [] }; for (const k of ["first", "name", "plate", "vehicle", "blood", "allergies", "medicines", "conditions", "mobile", "email", "instagram", "facebook", "link", "area", "insuranceEnds"] as const) y[k] = y[k] ?? ""; y.contacts = y.contacts.map((c) => ({ name: c.name || "Family", relation: c.relation || "", mobile: c.mobile || "" })); return y; };
export default function Emergency({ code, direct = false }: { code: string; direct?: boolean }) {
  const { ready, rider, key } = useStore(); const [refused, setRefused] = useState<"" | "blocked" | "busy">(""); const [asked, setAsked] = useState<Asked | null>(null);
  const [r, setR] = useState<PublicRider | null | undefined>(undefined); const [failed, setFailed] = useState(false); const [tries, setTries] = useState(0);
  const [view, setView] = useState<View>("main"); const lang = useLang();
  const [place, setPlace] = useState<Place | null>(null); const [locState, setLocState] = useState<LocState>("idle"); const stop = useRef<() => void>(() => {});
  const [sample, setSample] = useState(""); const [open, setOpen] = useState(direct);

  useEffect(() => {
    if (!ready) return;
    if (!open) return;
    if (code === SAMPLE_CODE) return setR(publicView(rider?.code === code ? rider : SAMPLE));
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return setR(null);
    let on = true; setFailed(false);
    db.open(code, sessionId(), key).then((x) => { if (!on) return; if (x && "error" in x) return setRefused(x.error); setR(x && whole(x)); if (x?.asked) setAsked({ token: x.asked, phones: -1, contacts: [] }); }).catch(() => on && setFailed(true));
    return () => { on = false; };
    // The rider on this phone only matters for the sample page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, code, tries, open]);
  useEffect(() => { window.scrollTo(0, 0); }, [view, open]);
  // The owner can accept or decline while the helper is here. Declining hides the numbers again.
  const [answer, setAnswer] = useState<"" | "Accepted" | "Declined">(""); const token = asked?.token;
  useEffect(() => {
    setAnswer(""); if (!token) return; let on = true;
    const look = () => { if (document.visibilityState === "visible") db.askStatus(token).then((x) => { if (!on || !x) return; setAnswer(x.answer); if (x.answer === "Declined") setR((o) => o && { ...o, contacts: o.contacts.map((c) => ({ ...c, mobile: "" })) }); else if (x.contacts.length) setR((o) => o && { ...o, contacts: x.contacts }); }).catch(() => {}); };
    look(); const i = setInterval(look, 10000); return () => { on = false; clearInterval(i); };
  }, [token]);

  // Reads the GPS of the phone that is open now, and keeps improving it until the helper leaves this screen.
  const locate = useCallback(() => {
    stop.current(); setPlace(null);
    const g = navigator.geolocation; if (!g) return setLocState("weak");
    setLocState("busy"); let on = true; let best: { acc: number; at: number } | null = null;
    const got = (p: GeolocationPosition) => {
      const acc = Math.max(5, Math.round(p.coords.accuracy)); if (!on || (best && acc > best.acc && p.timestamp - best.at < 15000)) return;
      best = { acc, at: p.timestamp }; const lat = p.coords.latitude.toFixed(6), lng = p.coords.longitude.toFixed(6);
      setPlace({ lat, lng, acc, url: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` }); setLocState("idle");
    };
    const bad = (e: GeolocationPositionError) => { if (on && !best && e.code === e.PERMISSION_DENIED) setLocState("denied"); };
    g.getCurrentPosition(got, bad, { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 });
    const id = g.watchPosition(got, bad, { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 });
    const timer = setTimeout(() => { if (on && !best) setLocState((x) => (x === "busy" ? "weak" : x)); }, 20000);
    stop.current = () => { on = false; g.clearWatch(id); clearTimeout(timer); };
  }, []);
  useEffect(() => () => stop.current(), []);

  const isSample = code === SAMPLE_CODE;
  if (!open) return <Gateway sample={isSample} onHelp={() => setOpen(true)} />;
  if (refused) return <Phone night><Top title="RideSafe" /><main className="body"><div className="stack tight"><h1>{refused === "blocked" ? "This page is closed for you" : "Too many pages opened"}</h1><p className="muted">{refused === "blocked" ? "This browser was blocked because of unusual activity. In an emergency, call 112." : "Wait 10 minutes and try again. In an emergency, call 112."}</p></div><a className="btn sos" href="tel:112"><PhoneIcon size={22} aria-hidden /> Call 112</a></main></Phone>;
  if (r === undefined) return <Phone night><Top title="RideSafe" /><main className="body"><div className="stack tight" role="status"><h1>{failed ? "The page did not load" : "Opening..."}</h1><p className="muted">{failed ? "The internet may be weak here. You can still call 112." : "You do not need to wait to call 112."}</p></div><div className="stack"><a className="btn sos" href="tel:112"><PhoneIcon size={22} aria-hidden /> Someone hurt? Call 112</a>{failed && <button className="btn quiet" onClick={() => setTries(tries + 1)}>Try again</button>}</div></main></Phone>;
  if (r === null) return <NotFound code={code} />;
  if (r.pending) return <Waiting r={r} lang={lang} />;

  const t = makeT(lang); const n = r.first; const first = r.contacts[0]; const free = isSample ? !!asked : r.contacts.some((c) => c.mobile); const people = free ? r.contacts.filter((c) => c.mobile) : [];
  // The sample page must never start a real call or message.
  const guard = (what: string) => (e: React.MouseEvent) => { if (isSample) { e.preventDefault(); setSample(what); } };
  const Tel = ({ num, cls, children, what, onGo }: { num: string; cls: string; children: React.ReactNode; what: string; onGo?: () => void }) =>
    <a className={cls} href={isSample ? "#" : "tel:" + num} onClick={(e) => { guard(what)(e); onGo?.(); }}>{children}</a>;
  const locText = `${r.first} may be hurt. I scanned the RideSafe sticker on ${r.plate}.` + (place ? ` We are here: ${place.url} (within ${place.acc} metres)` : " Please call me.");
  const askBtn = (cls = "btn") => <button type="button" className={cls} onClick={() => { stop.current(); setPlace(null); setLocState("idle"); setView(asked ? "asked" : "ask"); }}><Users size={22} aria-hidden /> {asked ? (answer === "Declined" ? t("askNo") : t("askSent")) : t("askB")}</button>;
  const rows = <div className="card">{r.contacts.map((c, i) => free && c.mobile ? <ContactRow key={i} c={c} call={t("call")} Tel={Tel} /> : <Row key={i} title={c.name.split(" ")[0]} note={c.relation} end={<Lock size={18} color="var(--muted)" aria-label={t("hiddenNo")} />} />)}</div>;
  const kin = <>{rows}{!free && askBtn("btn quiet")}</>;
  const help = () => { setView("help"); locate(); };
  const top = <>{isSample && <div className="banner">Sample page. Nothing here makes a real call.</div>}</>;
  const modal = sample && <Modal title="This is a sample" onClose={() => setSample("")}><p>{`On a real sticker, this would ${sample}.`}</p><button className="btn" autoFocus onClick={() => setSample("")}>OK</button></Modal>;
  const wrap = (x: React.ReactNode) => <Phone theme={r.theme} night lang={lang} wide>{top}{x}{modal}</Phone>;

  const nearby = <section className="stack"><div><h2>{t("near")}</h2><p className="small muted">{t("nearD")}</p></div><div className="near">{([[Hospital, "hospital", "hospital"], [Siren, "station", "police station"], [Fuel, "fuel", "petrol pump"], [Wrench, "repair", "vehicle repair shop"]] as const).map(([I, k, q]) => <a key={k} className="pick" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q + " near me")}`} target="_blank" rel="noopener noreferrer"><I size={22} aria-hidden color="var(--act)" /> {t(k)}</a>)}</div></section>;
  const numbers = <section className="stack"><h2>{t("numbers")}</h2><div className="card">{([["108", "n108", "n108d"], ["1033", "n1033", "n1033d"]] as const).map(([num, a, b]) => <div className="row" key={num}><span className="t"><span className="strong">{t(a)}</span><span className="small muted">{t(b)}</span></span><Tel num={num} cls="callbtn" what={"call " + num}><PhoneIcon size={20} aria-hidden /> {num}</Tel></div>)}</div></section>;
  if (view === "ask") return wrap(<AskForm code={code} sample={isSample} place={place} state={locState} locate={locate} stop={() => { stop.current(); setPlace(null); setLocState("idle"); }} onBack={() => setView("main")} onDone={(a) => { setAsked(a); if (a.contacts.length) setR({ ...r, contacts: a.contacts }); setView("asked"); }} t={t} />);
  if (view === "asked" && asked) return wrap(<AskDone a={asked} answer={answer} contacts={people} sample={isSample} call={(c) => <ContactRow c={c} call={t("call")} Tel={Tel} />} onHelp={help} onBack={() => setView("main")} onGone={() => { setAsked(null); setR({ ...r, contacts: r.contacts.map((c) => ({ ...c, mobile: "" })) }); }} t={t} />);
  if (view === "message") return wrap(<Message r={r} onBack={() => { stop.current(); setPlace(null); setLocState("idle"); setView("main"); }} guard={guard} place={place} state={locState} locate={locate} sample={isSample} t={t} />);
  if (view === "docs") return wrap(<AskPapers r={r} sample={isSample} onBack={() => setView("main")} t={t} />);
  if (view === "police") return wrap(<Police r={r} sample={isSample} onBack={() => setView("main")} ask={() => setView("docs")} t={t} family={first && kin} />);
  if (view === "help") return wrap(<>
    <Top title={t("helping", { n })} onBack={() => { stop.current(); setView("main"); }} />
    <main className="body narrow">
      <section className="dark stack"><p className="small" style={{ color: "var(--on-dark-muted)" }}>{t("read")}</p>
        <p className="title">{t("oneHurt")} {[r.vehicle.split(",")[0], r.plate].filter(Boolean).join(", ")}. {place ? `${place.lat}, ${place.lng}.` : locState === "busy" ? "" : t("noLoc")}</p>
        <p className="small" style={{ color: "var(--on-dark-muted)" }}>{place ? t("within", { m: place.acc }) : locState === "busy" ? t("getting") : ""}</p>
        <ReadAloud lang={lang} label={t("aloud")} text={`${t("oneHurt")} ${r.vehicle ? r.vehicle.split(",")[0] + "," : ""} ${r.plate.replace(/\s/g, "").split("").join(" ")}. ${place ? `${place.lat}, ${place.lng}.` : t("noLoc")}`} /></section>
      <section className="stack"><h2>{t("todo")}</h2>
        <Tel num="112" cls="btn sos" what="call 112"><PhoneIcon size={22} aria-hidden /> 1. {t("s1")}</Tel>
        {first && <><h2 style={{ marginTop: 8 }}>2. {t("s2")}</h2>{free && <p className="small muted">{t("next")}</p>}{kin}</>}
        <h2 style={{ marginTop: 8 }}>{first ? "3" : "2"}. {t("s3")}</h2>
        <SendLocation place={place} state={locState} retry={locate} people={people} text={locText} sample={isSample} guard={guard} t={t} /></section>
      <section className="stack"><h2>{t("until")}</h2><div className="card"><Row icon={Hand} title={t("c1")} note={t("c1d")} /><Row icon={ShieldCheck} title={t("c2")} note={t("c2d")} /><Row icon={HeartPulse} title={t("c3")} note={t("c3d")} /></div></section>
      {people.length > 0 && <section className="stack"><h2>{t("update")}</h2><Update r={{ ...r, contacts: people }} code={code} place={place} sample={isSample} guard={guard} t={t} /></section>}
      {nearby}{numbers}
      <div className="panel good"><ShieldCheck aria-hidden /><p><b>{t("safe")}</b><br />{t("safeD")}</p></div>
    </main></>);

  return wrap(<>
    <Top title="RideSafe" />
    <main className="body split-view"><div className="col lead">
      {r.stolen && <div className="panel sos"><TriangleAlert aria-hidden /><p><b>This vehicle is reported stolen.</b><br />Please call the police on 112, then the owner.</p></div>}
      {r.stopped && <div className="panel amber"><TriangleAlert aria-hidden /><p>The owner has stopped this sticker. Call 112 if someone is hurt.</p></div>}
      <section className="stack"><Plate n={r.plate} big /><div style={{ display: "flex", gap: 16, alignItems: "center" }}><Avatar src={r.photo} name={r.name} /><div><p className="title">{r.name}</p><p className="muted">{r.vehicle}</p>{r.area && <p className="small muted">{r.area}</p>}</div></div>{!!r.others?.length && <div className="stack" style={{ gap: 8 }}><p className="strong">{t("othersT")}</p><div className="vpick" role="group" aria-label={t("othersT")}><span className="pick" aria-current="true"><span><b data-en>{r.plate}</b><span className="small">{r.vehicle.split(",")[0]}</span></span></span>{r.others.map((o) => isSample ? <button type="button" className="pick" key={o.plate} onClick={() => setSample(`open the page for ${o.plate}`)}><CarIcon kind={o.kind} /><span><b data-en>{o.plate}</b><span className="small">{o.vehicle}</span></span></button> : <Link className="pick" key={o.code} replace href={`/s/${o.code}?open=1`}><CarIcon kind={o.kind} /><span><b data-en>{o.plate}</b><span className="small">{o.vehicle}</span></span></Link>)}</div></div>}</section>
      <section className="sos-panel"><div><h1>{t("hurt", { n })}</h1><p style={{ marginTop: 4 }}>{t("callFirst")}</p></div>
        <div className="stack"><Tel num="112" cls="btn onsos" what="call 112" onGo={() => setTimeout(help, 400)}><PhoneIcon size={22} aria-hidden /> {t("call112")}</Tel>
          {first && (free && first.mobile ? <Tel num={first.mobile} cls="btn outsos" what={`call ${first.name}`}><PhoneIcon size={22} aria-hidden /> {t("callP", { p: first.name.split(" ")[0] })}</Tel> : askBtn("btn outsos"))}</div>
        <button className="btn link" onClick={help}><MapPin size={20} aria-hidden /> {t("todo")}</button></section>
      </div><div className="col">
      {(r.blood || r.age != null || r.allergies || r.medicines || r.conditions) && <section className="stack"><h2>{t("medic")}</h2><div className="card">
        {r.blood && <div className="row"><span className="blood">{r.blood}</span><span className="strong">{t("blood")}</span></div>}{r.age != null && <div className="row"><span className="t strong">{t("age", { a: r.age })}</span></div>}
        {r.allergies && (NONE.test(r.allergies.trim()) ? <Row icon={HeartPulse} title={t("noAllergy")} note={t("allergyNote")} /> : <Row icon={TriangleAlert} tone="var(--sos-text)" title={t("allergic", { x: r.allergies })} note={t("allergyNote")} />)}
        {r.medicines && <Row icon={Pill} title={t("medicines")} note={r.medicines} />}{r.conditions && <Row icon={HeartPulse} title={t("conditions")} note={r.conditions} />}</div></section>}
      {r.health?.company && <section className="stack"><h2>{t("health")}</h2><div className="card">{([["company", r.health.company], ["policy", r.health.policy], ["holder", r.health.holder], ["valid", showDate(r.health.ends)], ["cover", r.health.cover && "₹" + r.health.cover]] as const).filter((x) => x[1]).map(([k, v]) => <div className="row" key={k} style={{ minHeight: 0 }}><span className="t"><span className="small muted">{t(k)}</span><span className="strong">{v}</span></span></div>)}
        {r.health.helpline && <a className="row" href={isSample ? "#" : "tel:" + r.health.helpline.replace(/\s/g, "")} onClick={guard("call the insurance helpline")}><PhoneIcon color="var(--act)" aria-hidden /><span className="t"><span className="strong">{t("helpline")}</span><span className="small muted">{r.health.helpline}</span></span></a>}</div></section>}
      {first && <section className="stack"><h2>{t("family")}</h2>{kin}</section>}
      {(r.docs.length > 0 || r.police || r.papers) && <section className="stack"><h2>{t("papers")}</h2><DocList docs={r.docs} label={t} onSample={isSample ? () => setSample("open this document") : undefined}>{r.police && <Row icon={BadgeCheck} title={t("police")} note={t("policeD")} onClick={() => setView("police")} />}{r.papers && <Row icon={FileText} title={t("docs")} note={t("docsD")} onClick={() => setView("docs")} />}</DocList></section>}
      {nearby}{numbers}
      {(r.canMessage || r.showMobile || r.instagram || r.facebook || r.email || r.link) && <section className="stack"><h2>{t("contact", { n })}</h2><div className="card">
        {r.canMessage && <Row icon={MessageCircle} title={t("message")} note={t("messageD")} onClick={() => { stop.current(); setPlace(null); setLocState("idle"); setView("message"); }} />}
        {r.showMobile && r.mobile && <a className="row" href={isSample ? "#" : "tel:" + r.mobile} onClick={guard("call " + n)}><PhoneIcon color="var(--act)" aria-hidden /><span className="t"><span className="strong">{t("callOwner", { n })}</span><span className="small muted">{showMobile(r.mobile)}</span></span></a>}
        {r.email && <Row icon={Mail} title={t("email", { n })} note={r.email} href={"mailto:" + r.email} />}
        {([["Instagram", r.instagram, "https://instagram.com/"], ["Facebook", r.facebook, "https://facebook.com/"]] as const).map(([l, h, u]) => handle(h) && <a className="row" key={l} href={isSample ? "#" : u + encodeURIComponent(handle(h))} target={isSample ? undefined : "_blank"} rel="noopener noreferrer" onClick={guard("open " + l)}><Link2 color="var(--act)" aria-hidden /><span className="t"><span className="strong">{l}</span><span className="small muted">{handle(h)}</span></span></a>)}
        {safeLink(r.link) && <Row icon={Link2} title="Website" note={r.link} href={safeLink(r.link)} />}</div></section>}
      <section className="stack"><h2>{t("vehicle")}</h2><div className="card"><Row icon={Car} title={r.vehicle || r.plate} note={r.plate} />{r.insuranceEnds && <Row icon={ShieldCheck} title={t("insured", { d: showDate(r.insuranceEnds) })} note={t("insuredD")} />}</div></section>
      <p className="small muted center">{r.ended ? t("ended") : t("foot", { n })}</p>
    </div></main></>);
}

const CarIcon = ({ kind }: { kind: string }) => kind === "car" ? <Car size={20} aria-hidden /> : <BikeIcon size={20} aria-hidden />;
type TelC = (p: { num: string; cls: string; children: React.ReactNode; what: string }) => React.ReactNode;
function ContactRow({ c, call, Tel }: { c: PublicRider["contacts"][number]; call: string; Tel: TelC }) {
  return <div className="row"><span className="t"><span className="strong">{c.name}</span><span className="small muted">{c.relation}</span></span>{Tel({ num: c.mobile, cls: "callbtn", what: "call " + c.name, children: <><PhoneIcon size={20} aria-hidden /> {call}<span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}> {c.name}</span></> })}</div>;
}

function SendLocation({ place, state, retry, people, text, sample, guard, t }: { place: Place | null; state: LocState; retry: () => void; people: PublicRider["contacts"]; text: string; sample: boolean; guard: Guard; t: ReturnType<typeof makeT> }) {
  const share = async (e: React.MouseEvent) => { if (sample) return guard("open your phone's share menu with this location")(e); try { await navigator.share({ text }); } catch { /* closed by the helper */ } };
  return <div className="stack">
    <div className="card"><div className="row" role="status"><MapPin color="var(--act)" aria-hidden /><span className="t"><span className="strong">{place ? t("locOk") : state === "denied" ? t("locOff") : state === "weak" ? t("locWeak") : t("getting")}</span>
      <span className="small muted">{place ? t("within", { m: place.acc }) : state === "denied" ? t("locOffD") : state === "weak" ? t("locWeakD") : t("locAsk")}</span></span>
      {(place || state !== "busy") && <button className="callbtn" onClick={retry}><RefreshCw size={20} aria-hidden /> {place ? t("locNew") : t("locTry")}</button>}</div>
      {place && <a className="row" href={place.url} target="_blank" rel="noopener noreferrer"><ExternalLink color="var(--act)" aria-hidden /><span className="t"><span className="strong">{t("locMap")}</span><span className="small muted">{place.lat}, {place.lng}</span></span></a>}</div>
    {place && <SendAll people={people} text={text} sample={sample} guard={guard} t={t} />}
    {place && typeof navigator.share === "function" && <button className="btn quiet" onClick={share}><Share2 size={22} aria-hidden /> {t("locShare")}</button>}
  </div>;
}

function ReadAloud({ text, lang, label }: { text: string; lang: Lang; label: string }) {
  const [ok, setOk] = useState(false);
  useEffect(() => { const v = window.speechSynthesis; if (!v) return; const look = () => setOk(v.getVoices().some((x) => x.lang.toLowerCase().startsWith(lang))); look(); v.addEventListener?.("voiceschanged", look); return () => { v.removeEventListener?.("voiceschanged", look); v.cancel(); }; }, [lang]);
  if (!ok) return null;
  return <button className="btn quiet mini" style={{ alignSelf: "flex-start" }} onClick={() => { const v = window.speechSynthesis; v.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = lang === "ta" ? "ta-IN" : "en-IN"; u.rate = 0.9; v.speak(u); }}><Volume2 size={20} aria-hidden /> {label}</button>;
}
/** Short updates for the family after the first call. The message itself is in English. */
function Update({ r, code, place, sample, guard, t }: { r: PublicRider; code: string; place: Place | null; sample: boolean; guard: Guard; t: ReturnType<typeof makeT> }) {
  const [i, setI] = useState(0); const [hosp, setHosp] = useState(""); const [note, setNote] = useState(""); const [link, setLink] = useState("");
  const list = [["u1", `I am with ${r.first}. Help has been called.`], ["u2", "The ambulance has come."], ["u3", `${r.first} is being taken to ${hosp.trim() || "hospital"}.`]] as const;
  const say = `${list[i][1]}${note.trim() ? " " + note.trim() : ""}`;
  const text = `RideSafe: ${say} (${r.plate})${place ? ` Place: ${place.url}` : ""}${link ? ` Photo or voice: ${link}` : ""}`;
  return <div className="stack"><div className="stack" role="radiogroup" aria-label={t("update")} style={{ gap: 8 }}>{list.map(([k], x) => <Choice key={k} on={x === i} title={t(k)} onClick={() => setI(x)} />)}</div>
    {i === 2 && <Field label={t("hospName")} value={hosp} onChange={setHosp} max={80} />}
    <Field label={t("noteMore")} value={note} onChange={setNote} area max={160} />
    <Attach code={code} text={say} sample={sample} onLink={setLink} t={t} />
    <SendAll people={r.contacts} text={text} sample={sample} guard={guard} t={t} /></div>;
}

type Guard = (what: string) => (e: React.MouseEvent) => void;
function Message({ r, onBack, guard, place, state, locate, sample, t }: { sample: boolean; t: ReturnType<typeof makeT>; r: PublicRider; onBack: () => void; guard: Guard; place: Place | null; state: LocState; locate: () => void }) {
  const list = ["It is blocking the way", "Lights are left on", "It has fallen or is damaged", "I found this vehicle"]; const [i, setI] = useState(0); const [note, setNote] = useState(""); const [link, setLink] = useState("");
  const text = `RideSafe: about your vehicle ${r.plate}. ${list[i]}.${note.trim() ? " " + note.trim() : ""}${place ? ` It is here: ${place.url}` : ""}${link ? ` Photo or voice: ${link}` : ""}`;
  return <><Top title="Message the owner" onBack={onBack} /><main className="body narrow"><div><Plate n={r.plate} /></div>
    <div className="stack" role="radiogroup" aria-label="What is wrong?"><h2>What&apos;s wrong?</h2>{list.map((x, k) => <Choice key={x} on={k === i} title={x} onClick={() => setI(k)} />)}</div>
    <Field label="Add a note (optional)" value={note} onChange={setNote} placeholder="For example, blocking the hospital gate" />
    <Attach code={r.code} text={`${list[i]}.${note.trim() ? " " + note.trim() : ""}`} sample={sample} onLink={setLink} t={t} />
    <div className="card"><div className="row" role="status"><MapPin color="var(--act)" aria-hidden /><span className="t"><span className="strong">{place ? "Location added" : state === "busy" ? "Finding where you are..." : state === "idle" ? "Where is the vehicle?" : "Location not found"}</span><span className="small muted">{place ? `Within ${place.acc} metres` : state === "denied" ? "Allow location for this site, then try again" : state === "busy" ? "If your phone asks, tap Allow" : "Add a map link so the owner can find it (optional)"}</span></span>{!place && state !== "busy" && <button className="callbtn" onClick={locate}>{state === "idle" ? "Add" : "Try again"}</button>}</div></div>
    <div className="foot"><a className="btn" href={wa(r.mobile, text)} target="_blank" rel="noopener noreferrer" onClick={guard("open WhatsApp with this message for the owner")}><Send size={20} aria-hidden /> Send on WhatsApp</a>
      <a className="btn quiet" href={smsTo([r.mobile], text)} onClick={guard("open a text message for the owner")}>Send as SMS</a><p className="small muted center">The owner will see your number.</p></div></main></>;
}
function Police({ r, sample, onBack, ask, t, family }: { family: React.ReactNode; r: PublicRider; sample: boolean; onBack: () => void; ask: () => void; t: (k: DocKind) => string }) {
  const [name, setName] = useState(""); const [badge, setBadge] = useState(""); const [pin, setPin] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [docs, setDocs] = useState<PublicRider["docs"] | null>(null);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); if (name.trim().length < 2 || badge.trim().length < 2) return setErr("Type your name, station and badge number."); if (!/^\d{6}$/.test(pin)) return setErr("The police code has 6 digits."); setBusy(true); setErr("");
    if (sample) { setDocs([{ kind: "licence", link: "" }, { kind: "rc", link: "" }, { kind: "insurance", link: "" }]); return setBusy(false); }
    try { const x = await db.police(r.code, pin, name, badge); if ("error" in x) setErr(x.error === "wrong" ? "That code is not right. Ask the owner for their police code." : x.error === "locked" ? "Too many wrong tries. Wait 15 minutes." : "These documents are not available now."); else setDocs(x.docs); } catch { setErr("No connection. Check your internet and try again."); } setBusy(false);
  };
  return <><Top title="Police" onBack={onBack} /><main className="body narrow">{docs ? <><div className="stack tight"><h1>{`Documents for ${r.plate}`}</h1><p className="muted">{sample ? "This is a sample, so the files do not open." : `${r.first} can see that you opened these.`}</p></div><DocList docs={docs} label={t} onSample={sample ? () => {} : undefined} /></> : <>
    <div className="stack tight"><h1>Open the documents</h1><p className="muted">Ask the owner to show you their 6-digit police code. It is in their RideSafe account, under Documents. Your name and the time are shown to them.</p></div>
    <form className="stack wide" onSubmit={go}><Field label="Your name" value={name} onChange={(v) => { setName(v); setErr(""); }} autoComplete="name" max={60} /><Field label="Station and badge number" value={badge} onChange={(v) => { setBadge(v); setErr(""); }} max={80} /><Field label="Police code" value={pin} onChange={(v) => { setPin(v.replace(/\D/g, "")); setErr(""); }} inputMode="numeric" max={6} autoComplete="off" />{err && <p className="panel sos" role="alert">{err}</p>}<button className="btn" disabled={busy}>{busy ? "Checking..." : "Open documents"}</button></form>
    {r.papers && <button className="btn quiet" onClick={ask}>No code? Send a request instead</button>}{family && <section className="stack"><div><h2>The owner cannot talk?</h2><p className="small muted">Call the family. They may have the code.</p></div>{family}</section>}</>}</main></>;
}
/** The owner signed up, but the payment is not confirmed yet. */
function Waiting({ r, lang }: { r: PublicRider; lang: Lang }) {
  const t = makeT(lang); return <Phone theme={r.theme} night lang={lang}><Top title="RideSafe" /><main className="body"><div className="stack"><Plate n={r.plate} big />{r.stolen && <div className="panel sos"><TriangleAlert aria-hidden /><p><b>This vehicle is reported stolen.</b><br />Please call the police on 112, then the owner.</p></div>}<div className="stack tight"><span className="one"><Chip tone="amber">{t("wait")}</Chip></span><h1>{t("waitT")}</h1><p className="muted">{t("waitD")}</p></div></div>
    <a className="btn sos" href="tel:112"><PhoneIcon size={22} aria-hidden /> {t("g112")}</a><div className="card"><Row icon={PhoneIcon} title={t("waitL")} note={t("waitLD")} /><Row icon={Hand} title={t("c1")} note={t("c1d")} /><Row icon={ShieldCheck} title={t("c2")} note={t("c2d")} /><Row icon={HeartPulse} title={t("c3")} note={t("c3d")} /></div>
    <section className="stack"><h2>{t("waitO")}</h2><Link className="btn quiet" href="/owner/orders">{t("waitP")}</Link></section></main></Phone>;
}
function NotFound({ code }: { code: string }) {
  return <Phone night><Top title="RideSafe" /><main className="body"><div className="stack tight"><h1>No rider has this code</h1><p className="muted">{`Code ${code.slice(0, 12)}. It may be typed wrong, or the owner has replaced this sticker.`}</p></div>
    <div className="stack"><a className="btn sos" href="tel:112"><PhoneIcon size={22} aria-hidden /> Someone hurt? Call 112</a><Link className="btn quiet" href="/scan?help=1">Type the vehicle number</Link></div>
    <div className="card"><Row icon={PhoneIcon} title="You can still get help" note="112 works without RideSafe" /><Row icon={ShieldCheck} title="Look for an ID or phone" note="Many phones show emergency contacts when locked" /></div></main></Phone>;
}
