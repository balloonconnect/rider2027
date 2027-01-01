"use client";
import { Camera, Check, Image as ImageIcon, MessageCircle, Mic, Send, Square, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PublicRider } from "@/lib/data";
import { db } from "@/lib/db";
import type { makeT } from "@/lib/i18n";
import { smsTo, wa } from "@/lib/util";
type T = ReturnType<typeof makeT>; type Guard = (what: string) => (e: React.MouseEvent) => void;

/** One SMS reaches everyone. WhatsApp only opens one person at a time, so each has a button. */
export function SendAll({ people, text, sample, guard, t }: { people: PublicRider["contacts"]; text: string; sample: boolean; guard: Guard; t: T }) {
  const [done, setDone] = useState<Record<string, string>>({}); if (!people.length) return null;
  return <div className="stack"><a className="btn" href={sample ? "#" : smsTo(people.map((c) => c.mobile), text)} onClick={guard(`send this by SMS to ${people.map((c) => c.name).join(", ")}`)}><MessageCircle size={22} aria-hidden /> {people.length > 1 ? t("smsAll", { n: people.length }) : t("locSms", { p: people[0].name.split(" ")[0] })}</a>
    <div className="card">{people.map((c, i) => { const sent = done[i] === text; return <div className="row" key={i}><span className="t"><span className="strong">{c.name}</span><span className="small muted">{c.relation}</span></span><a className={"callbtn wa" + (sent ? " done" : "")} href={sample ? "#" : wa(c.mobile, text)} target={sample ? undefined : "_blank"} rel="noopener noreferrer" aria-label={`WhatsApp ${c.name}`} onClick={(e) => { guard("send this to " + c.name + " on WhatsApp")(e); setDone((d) => ({ ...d, [i]: text })); }}>{sent ? <Check size={20} aria-hidden /> : <Send size={20} aria-hidden />} WhatsApp</a></div>; })}</div>
    {people.length > 1 && <p className="small muted">{t("waNote")}</p>}</div>;
}

async function small(file: File): Promise<string> {
  const url = URL.createObjectURL(file); try {
    const img = new Image(); img.src = url; await img.decode(); let side = 1280, q = 0.74;
    for (;;) { const k = Math.min(1, side / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); const d = c.toDataURL("image/jpeg", q); if (d.length < 600000 || side < 500) return d; side *= 0.8; q = 0.66; }
  } finally { URL.revokeObjectURL(url); }
}
const MAX = 60; const KINDS = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"];
/** Optional photo and voice note. They are uploaded, and the message carries a private link to them. */
export function Attach({ code, text, sample, onLink, t }: { code: string; text: string; sample: boolean; onLink: (url: string) => void; t: T }) {
  const [photo, setPhoto] = useState(""); const [voice, setVoice] = useState(""); const [play, setPlay] = useState(""); const [rec, setRec] = useState(false); const [sec, setSec] = useState(0); const [busy, setBusy] = useState(false); const [ok, setOk] = useState(false); const [err, setErr] = useState("");
  const r = useRef<MediaRecorder | null>(null); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; r.current?.stream.getTracks().forEach((x) => x.stop()); }; }, []);
  useEffect(() => { if (!rec) return; const i = setInterval(() => setSec((s) => s + 1), 1000); return () => clearInterval(i); }, [rec]);
  useEffect(() => { if (rec && sec >= MAX && r.current?.state === "recording") r.current.stop(); }, [rec, sec]);
  useEffect(() => () => { if (play) URL.revokeObjectURL(play); }, [play]);
  const changed = () => { setOk(false); setErr(""); onLink(""); };
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; changed(); try { setPhoto(await small(f)); } catch { setErr(t("photoBad")); } };
  const start = async () => {
    changed(); if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setErr(t("micNo"));
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true }); if (!alive.current) return s.getTracks().forEach((x) => x.stop());
      const kind = KINDS.find((k) => MediaRecorder.isTypeSupported(k)); const m = new MediaRecorder(s, { ...(kind ? { mimeType: kind } : {}), audioBitsPerSecond: 32000 }); const parts: Blob[] = [];
      m.ondataavailable = (x) => { if (x.data.size) parts.push(x.data); };
      m.onstop = () => { s.getTracks().forEach((x) => x.stop()); if (!alive.current) return; setRec(false); const type = (m.mimeType || parts[0]?.type || "audio/mp4").split(";")[0]; const b = new Blob(parts, { type }); if (!b.size) return setErr(t("micNo")); setPlay(URL.createObjectURL(b)); const fr = new FileReader(); fr.onload = () => setVoice(String(fr.result)); fr.readAsDataURL(b); };
      r.current = m; setSec(0); setVoice(""); setPlay(""); setRec(true); m.start(500);
    } catch { setErr(t("micNo")); }
  };
  const send = async () => { setBusy(true); setErr(""); try { const k = sample ? "sample" : await db.sendNote(code, text.slice(0, 300), photo || null, voice || null); if (!alive.current) return; setOk(true); onLink(`${location.origin}/m/${k}`); } catch (e) { setErr(String(e).includes("too_busy") ? t("upBusy") : t("upFail")); } setBusy(false); };
  return <div className="stack" style={{ gap: 8 }}><p className="small muted">{t("addMore")}</p>
    <div className="near"><label className="pick file full"><Camera size={22} aria-hidden color="var(--act)" /> {photo ? t("photoNew") : t("photo")}<input type="file" accept="image/*" onChange={pick} /></label>
      {rec ? <button type="button" className="pick rec" onClick={() => r.current?.stop()}><Square size={20} fill="currentColor" aria-hidden /> {t("stop")} 0:{String(sec).padStart(2, "0")}</button> : <button type="button" className="pick" onClick={start}><Mic size={22} aria-hidden color="var(--act)" /> {voice ? t("voiceNew") : t("voice")}</button>}</div>
    {(photo || voice) && <div className="card pad stack">{photo && <div className="split">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photo} alt={t("photo")} className="thumb" /><span style={{ flex: 1 }} /><button type="button" className="iconbtn" aria-label={t("remove")} onClick={() => { setPhoto(""); changed(); }}><Trash2 size={20} /></button></div>}
      {voice && <div className="split"><audio controls src={play} style={{ flex: 1, minWidth: 0 }} /><button type="button" className="iconbtn" aria-label={t("remove")} onClick={() => { setVoice(""); setPlay(""); changed(); }}><Trash2 size={20} /></button></div>}
      {ok ? <p className="small" role="status" style={{ display: "flex", gap: 8, color: "var(--good-text)" }}><Check size={20} aria-hidden /> {t("added")}</p> : <button type="button" className="btn quiet" onClick={send} disabled={busy}><ImageIcon size={20} aria-hidden /> {busy ? t("adding") : t("addTo")}</button>}<p className="small muted">{t("keep7")}</p></div>}
    {err && <p className="small" role="alert" style={{ color: "var(--sos-text)" }}>{err}</p>}</div>;
}
