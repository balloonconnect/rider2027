"use client";
import { Camera, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { makeT } from "@/lib/i18n";
type T = ReturnType<typeof makeT>;
/** Draws the picture small, and says no when it is black or blank. */
function shrink(src: CanvasImageSource, w: number, h: number): string {
  const k = Math.min(1, 480 / Math.max(w, h)); const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext("2d")!; g.drawImage(src, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0, sum = 0, sq = 0; for (let i = 0; i < d.length; i += 64) { const v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n++; sum += v; sq += v * v; } const mean = sum / n;
  if (mean < 18 || sq / n - mean * mean < 40) return ""; for (let q = 0.8; q > 0.3; q -= 0.15) { const s = c.toDataURL("image/jpeg", q); if (s.length < 190000) return s; } return "";
}
/** A live selfie from the front camera. If the camera cannot open in the page, the phone's own camera app is used. */
export default function Selfie({ photo, setPhoto, skip, setSkip, sample, error, t }: { photo: string; setPhoto: (p: string) => void; skip: boolean; setSkip: (s: boolean) => void; sample: boolean; error?: string; t: T }) {
  const [live, setLive] = useState(false); const [app, setApp] = useState(false); const [bad, setBad] = useState(false); const video = useRef<HTMLVideoElement>(null); const cam = useRef<MediaStream | null>(null); const alive = useRef(true);
  const off = () => { cam.current?.getTracks().forEach((x) => x.stop()); cam.current = null; };
  useEffect(() => { alive.current = true; return () => { alive.current = false; off(); }; }, []);
  useEffect(() => { if (live && video.current && cam.current) { video.current.srcObject = cam.current; video.current.play().catch(() => {}); } }, [live]);
  const open = async () => { setBad(false); setSkip(false); setPhoto(""); if (sample) return setPhoto("sample"); try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 } }, audio: false }); if (!alive.current) return s.getTracks().forEach((x) => x.stop()); cam.current = s; setLive(true); } catch { setApp(true); } };
  const done = (p: string) => { if (!p) return setBad(true); setBad(false); setPhoto(p); off(); setLive(false); };
  const snap = () => { const v = video.current; if (v?.videoWidth) done(shrink(v, v.videoWidth, v.videoHeight)); };
  const pick = async (f?: File) => { if (!f) return; try { const b = await createImageBitmap(f, { imageOrientation: "from-image" }); done(shrink(b, b.width, b.height)); } catch { setBad(true); } };
  return <section className="stack selfie" aria-label={t("sfT")} style={{ gap: 12 }}><div><h2>{t("sfT")}</h2><p className="small muted">{t("sfD")}</p></div>
    {photo ? <div className="sfshot">{photo === "sample" ? <span><Camera size={32} aria-hidden /></span> : <img src={photo} alt={t("sfT")} />}<button type="button" className="btn mini quiet" onClick={open}><RotateCcw size={18} aria-hidden /> {t("sfAgain")}</button></div>
      : live ? <><video ref={video} playsInline muted autoPlay aria-label={t("sfT")} /><button type="button" className="btn" onClick={snap}><Camera size={22} aria-hidden /> {t("sfSnap")}</button></>
      : app ? <label className="btn quiet"><Camera size={22} aria-hidden /> {t("sfApp")}<input type="file" accept="image/*" capture="user" className="sr" onChange={(e) => pick(e.target.files?.[0])} /></label>
      : <button type="button" className="btn quiet" aria-invalid={!!error} onClick={open}><Camera size={22} aria-hidden /> {t("sfOpen")}</button>}
    {bad && <p className="small" role="alert" style={{ color: "var(--sos-text)" }}>{t("sfDark")}</p>}{error && <p className="small" role="alert" style={{ color: "var(--sos-text)" }}>{error}</p>}
    {!photo && <label className="tick"><input type="checkbox" checked={skip} onChange={(e) => { setSkip(e.target.checked); if (e.target.checked) { off(); setLive(false); } }} /><span>{t("sfSkip")}</span></label>}</section>;
}
