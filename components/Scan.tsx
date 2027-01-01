"use client";
import { CircleUserRound, Phone as PhoneIcon, Search, Siren } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SAMPLE, SAMPLE_CODE } from "@/lib/data";
import { db, type Found } from "@/lib/db";
import { sessionId } from "@/lib/guard";
import { makeT, type Lang } from "@/lib/i18n";
import { Phone, Plate, Row, Top } from "./ui";

export const LangPick = ({ lang, set }: { lang: Lang; set: (l: Lang) => void }) => <select aria-label="Language" className="langpick" value={lang} onChange={(e) => { const l = e.target.value as Lang; set(l); try { sessionStorage.setItem("rs-lang", l); } catch { /* only a convenience */ } }}><option value="en">English</option><option value="ta">தமிழ்</option></select>;
export const firstLang = (): Lang => { try { const s = sessionStorage.getItem("rs-lang"); if (s === "en" || s === "ta") return s; } catch { /* private mode */ } return navigator.language?.startsWith("ta") ? "ta" : "en"; };

/** First thing after a scan: owner, or someone who needs the details. */
export function Gateway({ lang, setLang, plate, sample, onHelp }: { lang: Lang; setLang: (l: Lang) => void; plate?: string; sample?: boolean; onHelp: () => void }) {
  const t = makeT(lang);
  return <Phone night lang={lang}>{sample && <div className="banner">Sample page. Nothing here makes a real call.</div>}<Top title="RideSafe" end={<LangPick lang={lang} set={setLang} />} /><main className="body"><div className="stack">{plate && <Plate n={plate} big />}<h1>{t("gTitle")}</h1></div>
    <div className="stack wide"><button className="gate sos" onClick={onHelp}><Siren size={32} aria-hidden /><span><b>{t("gHelp")}</b><span>{t("gHelpD")}</span></span></button>
      <Link className="gate" href="/owner"><CircleUserRound size={32} aria-hidden /><span><b>{t("gOwner")}</b><span>{t("gOwnerD")}</span></span></Link></div>
    <p className="small muted">{t("gNote")} <Link href="/privacy" style={{ textDecoration: "underline" }}>{t("aPriv")}</Link></p>
    <div className="foot"><a className="btn quiet" href="tel:112" style={{ color: "var(--sos-text)", background: "var(--sos-soft)" }}><PhoneIcon size={22} aria-hidden /> {t("g112")}</a></div></main></Phone>;
}
/** The common QR opens this. Every sticker is the same, so the helper types the number plate. */
export default function Scan({ help = false }: { help?: boolean }) {
  const go = useRouter(); const [lang, setLang] = useState<Lang>("en"); const [step, setStep] = useState(help); const [v, setV] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [many, setMany] = useState<Found[]>([]); const t = makeT(lang);
  useEffect(() => { setLang(firstLang()); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  const open = (c: string) => go.push(`/s/${c}?open=1`);
  const find = async (e: React.FormEvent) => {
    e.preventDefault(); const q = v.toUpperCase().replace(/[^A-Z0-9]/g, ""); setMany([]); if (q.length < 5) return setErr(t("pShort"));
    if (q === SAMPLE.plate.replace(/\s/g, "")) return open(SAMPLE_CODE); setBusy(true); setErr("");
    try {
      const x = await db.findPlate(q, sessionId()); if (!Array.isArray(x)) setErr(x.error === "blocked" ? t("blocked") : t("pBusy")); else if (x.length === 1) return open(x[0].code); else if (x.length) setMany(x);
      else if (/^[A-HJ-NP-Z2-9]{6}$/.test(q)) return open(q); else setErr(t("pNone"));
    } catch { setErr(t("pNet")); } setBusy(false);
  };
  if (!step) return <Gateway lang={lang} setLang={setLang} onHelp={() => setStep(true)} />;
  return <Phone night lang={lang}><Top title={t("gHelp")} onBack={() => { setStep(false); setErr(""); setMany([]); }} end={<LangPick lang={lang} set={setLang} />} /><main className="body"><a className="btn sos" href="tel:112"><PhoneIcon size={22} aria-hidden /> {t("g112")}</a>
    <form className="stack wide" onSubmit={find}><div className="stack tight"><h1>{t("pTitle")}</h1><p className="muted">{t("pWhere")}</p></div>
      <label className="field"><span>{t("pLabel")}</span><span className="plate big"><i aria-hidden>IND</i><input value={v} onChange={(e) => { setV(e.target.value); setErr(""); }} placeholder="TN 38 AB 1234" maxLength={16} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} aria-invalid={!!err} /></span></label>
      {err && <p className="panel sos" role="alert">{err}</p>}<button className="btn" disabled={busy}><Search size={20} aria-hidden /> {busy ? t("pLook") : t("pGo")}</button></form>
    {many.length > 0 && <section className="stack"><h2>{t("pMany")}</h2><div className="card">{many.map((m) => <Row key={m.code} title={m.first} note={m.vehicle} onClick={() => open(m.code)} />)}</div></section>}</main></Phone>;
}
