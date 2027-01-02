"use client";
import { BadgeCheck, Check, Phone as PhoneIcon, ShieldCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Contact } from "@/lib/data";
import { db } from "@/lib/db";
import { sessionId, solve } from "@/lib/guard";
import type { makeT } from "@/lib/i18n";
import { mobile10 } from "@/lib/util";
import Selfie from "./Selfie";
import { Choice, Field, Row, Top } from "./ui";
type T = ReturnType<typeof makeT>;
export const REASONS = [["r1", "Accident"], ["r2", "Medical emergency"], ["r3", "Vehicle problem"], ["r4", "Found the vehicle"], ["r5", "Other"]] as const;
type Place = { lat: string; lng: string; acc: number } | null;
export type Asked = { token: string; phones: number; contacts: Contact[] };
/** Name, mobile and reason before the family is contacted. No OTP. Location is added by itself when the phone allows it. */
export function AskForm({ code, sample, place, state, locate, stop, onBack, onDone, t }: { code: string; sample: boolean; place: Place; state: string; locate: () => void; stop: () => void; onBack: () => void; onDone: (a: Asked) => void; t: T }) {
  const [name, setName] = useState(""); const [m, setM] = useState(""); const [why, setWhy] = useState(0); const [msg, setMsg] = useState(""); const [ok, setOk] = useState(false); const [photo, setPhoto] = useState(""); const [skip, setSkip] = useState(false); const [trap, setTrap] = useState(""); const [err, setErr] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const [robot, setRobot] = useState<"" | "busy" | "ok" | "fail">(""); const answer = useRef({ check: "", answer: "", at: 0 });
  // The phone asks for permission when the form opens. Saying no never stops the request.
  const here = useRef({ place, state }); useEffect(() => { here.current = { place, state }; }, [place, state]); useEffect(() => { if (!sample) locate(); }, [sample, locate]);
  const check = async () => { if (robot === "busy") return; setRobot("busy"); setErr((e) => ({ ...e, robot: "" })); try { const c = await db.newCheck(); if ("error" in c) throw new Error("busy"); answer.current = { check: c.id, answer: await solve(c), at: Date.now() }; setRobot("ok"); } catch { setRobot("fail"); } };
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); const n = mobile10(m); const x: Record<string, string> = {}; if (name.trim().length < 2) x.name = t("aName"); if (!n) x.m = t("aMobile"); if (!photo && !skip) x.photo = t("sfNeed"); if (!ok) x.ok = t("aConsent"); if (robot !== "ok") x.robot = t("aRobot"); setErr(x);
    if (Object.keys(x).length) { setTimeout(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 0); return; }
    setBusy(true); if (sample) { stop(); return onDone({ token: "", phones: 2, contacts: [] }); }
    for (let i = 0; i < 20 && !here.current.place && here.current.state === "busy"; i++) await new Promise((r) => setTimeout(r, 200));
    const at = here.current.place;
    const body = { name: name.trim(), mobile: n, reason: REASONS[why][1], message: msg.trim(), ok: true, okLocation: !!at, ...(at ? { lat: at.lat, lng: at.lng, acc: String(at.acc) } : {}), website: trap, ...(photo ? { selfie: photo } : {}) };
    try {
      let a = await db.askContact(code, sessionId(), { ...body, ...answer.current });
      // The check may be too old if the form stayed open. Solve a new one without asking again.
      if ("error" in a && a.error === "check") { const c = await db.newCheck(); if (!("error" in c)) a = await db.askContact(code, sessionId(), { ...body, check: c.id, answer: await solve(c) }); }
      if ("error" in a) { setErr({ all: a.error === "blocked" ? t("blocked") : a.error === "busy" ? t("aBusy") : a.error === "off" ? t("aOff") : t("aFail") }); setBusy(false); return; }
      fetch("/api/notify", { method: "POST", keepalive: true }).catch(() => {}); stop(); onDone(a);
    } catch { setErr({ all: t("aNet") }); setBusy(false); }
  };
  const E = ({ k }: { k: string }) => err[k] ? <span className="small" role="alert" style={{ color: "var(--sos-text)" }}>{err[k]}</span> : null;
  return <><Top title={t("askT")} onBack={() => { stop(); onBack(); }} /><main className="body narrow"><a className="btn sos" href={sample ? "#" : "tel:112"} onClick={(e) => sample && e.preventDefault()}><PhoneIcon size={22} aria-hidden /> {t("g112")}</a>
    <p className="muted">{t("askD")}</p><form className="stack" style={{ gap: 24 }} onSubmit={send} noValidate>
      <div className="stack wide"><Field label={t("aNameL")} value={name} onChange={(v) => { setName(v); setErr((x) => ({ ...x, name: "" })); }} error={err.name} autoComplete="name" max={60} /><Field label={t("aMobileL")} value={m} onChange={(v) => { setM(v); setErr((x) => ({ ...x, m: "" })); }} error={err.m} inputMode="tel" autoComplete="tel" max={16} hint={t("noOtp")} /></div>
      <div className="stack" role="radiogroup" aria-label={t("aWhy")} style={{ gap: 8 }}><h2>{t("aWhy")}</h2>{REASONS.map(([k], i) => <Choice key={k} on={i === why} title={t(k)} onClick={() => setWhy(i)} />)}</div>
      <Selfie photo={photo} setPhoto={(p) => { setPhoto(p); setErr((x) => ({ ...x, photo: "" })); }} skip={skip} setSkip={(s) => { setSkip(s); setErr((x) => ({ ...x, photo: "" })); }} sample={sample} error={err.photo} t={t} />
      <Field label={t("noteMore")} value={msg} onChange={setMsg} area max={300} />
      <input className="trap" tabIndex={-1} aria-hidden autoComplete="off" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} />
      <div className="stack" style={{ gap: 8 }}><label className="tick"><input type="checkbox" checked={ok} aria-invalid={!!err.ok} onChange={(e) => { setOk(e.target.checked); setErr((x) => ({ ...x, ok: "" })); }} /><span>{t("aAgree")} <Link href="/privacy" style={{ textDecoration: "underline" }}>{t("aPriv")}</Link></span></label><E k="ok" /></div>
      <div className="stack" style={{ gap: 8 }}><label className="tick box"><input type="checkbox" checked={robot === "ok"} disabled={robot === "busy"} aria-invalid={!!err.robot} onChange={() => robot !== "ok" && check()} /><span>{robot === "busy" ? t("aChecking") : robot === "fail" ? t("aAgain") : t("aHuman")}</span>{robot === "ok" && <BadgeCheck color="var(--good-text)" aria-hidden />}</label><E k="robot" /></div>
      <p className="small muted">{t("aWarn")}</p>
      {err.all && <p className="panel sos" role="alert">{err.all}</p>}<button className="btn" disabled={busy}>{busy ? t("aSending") : t("aSend")}</button></form></main></>;
}
/** After sending: who was told, the numbers that are open now, and a way to take the details back. */
export function AskDone({ a, answer, contacts, sample, call, onHelp, onBack, onGone, t }: { a: Asked; answer: "" | "Accepted" | "Declined"; contacts: Contact[]; sample: boolean; call: (c: Contact) => React.ReactNode; onHelp: () => void; onBack: () => void; onGone: () => void; t: T }) {
  const [told, setTold] = useState(sample ? 2 : -1); const [gone, setGone] = useState(false); const [fail, setFail] = useState(false);
  useEffect(() => { if (sample || !a.token) return; let on = true; const ts = [2500, 6000, 12000, 65000].map((d) => setTimeout(() => db.askStatus(a.token).then((x) => on && x && setTold(x.told)).catch(() => {}), d)); return () => { on = false; ts.forEach(clearTimeout); }; }, [a.token, sample]);
  if (gone) return <><Top title="RideSafe" onBack={() => { onGone(); onBack(); }} /><main className="body narrow"><div className="stack tight"><h1>{t("dGone")}</h1><p className="muted">{t("dGoneD")}</p></div></main></>;
  return <><Top title={t("askT")} onBack={onBack} /><main className="body narrow"><div className="stack">{answer === "Declined" ? <ShieldCheck size={44} color="var(--muted)" aria-hidden /> : <Check size={44} color="var(--good-text)" aria-hidden />}<h1>{t(answer === "Declined" ? "dNo" : answer === "Accepted" ? "dYes" : "dTitle")}</h1><p className="muted" role="status">{answer === "Declined" ? t("dNoD") : answer === "Accepted" ? t("dYesD") : a.phones === 0 && contacts.length ? t("dNone") : told > 0 ? t("dTold", { n: told }) : t("dTelling")}</p>{!answer && !sample && !contacts.length && <p className="muted">{t("dWait")}</p>}</div>
    {contacts.length > 0 && <section className="stack"><h2>{t("dCall")}</h2><div className="card">{contacts.map((c, i) => <div key={i}>{call(c)}</div>)}</div></section>}
    <div className="stack"><button className="btn" onClick={onHelp}><ShieldCheck size={22} aria-hidden /> {t("dNext")}</button><a className="btn quiet" href={sample ? "#" : "tel:112"} onClick={(e) => sample && e.preventDefault()}><PhoneIcon size={22} aria-hidden /> {t("call112")}</a></div>
    {!!a.token && <div className="card"><Row icon={Trash2} title={t("dRemove")} note={t("dRemoveD")} onClick={async () => { setFail(false); try { await db.askWithdraw(a.token); setGone(true); } catch { setFail(true); } }} /></div>}{fail && <p className="small" role="alert" style={{ color: "var(--sos-text)" }}>{t("aNet")}</p>}</main></>;
}
