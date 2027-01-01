"use client";
import { ChevronRight, ExternalLink, FileText, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { driveFile } from "@/lib/drive";
import { safeLink } from "@/lib/util";
type D = { kind: string; link: string };
/** Papers open as a picture on this page. Google makes the picture from the file in the owner's Drive. */
export default function DocList({ docs, label, onSample, children }: { docs: D[]; label: (k: never) => string; onSample?: () => void; children?: React.ReactNode }) {
  const [d, setD] = useState<D | null>(null);
  return <><div className="card">{docs.map((x) => <button type="button" className="row" key={x.kind} onClick={() => (onSample ? onSample() : setD(x))}><FileText color="var(--act)" aria-hidden /><span className="t strong">{label(x.kind as never)}</span><ChevronRight size={20} color="var(--muted)" aria-hidden /></button>)}{children}</div>
    {d && <DocView link={d.link} title={label(d.kind as never)} onClose={() => setD(null)} />}</>;
}
function DocView({ link, title, onClose }: { link: string; title: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null); const f = driveFile(link); const [s, setS] = useState<"load" | "ok" | "fail">(f ? "load" : "fail"); const [big, setBig] = useState(false); const [all, setAll] = useState(false); const [n, setN] = useState(0);
  useEffect(() => { const e = box.current; e?.showModal(); const o = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = o; e?.close(); }; }, []);
  return <dialog className="docview" ref={box} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}><header><button type="button" className="iconbtn" aria-label="Close" onClick={onClose}><X size={24} /></button><h2>{title}</h2>{s === "ok" && !all && <button type="button" className="iconbtn" aria-label={big ? "Make smaller" : "Make bigger"} aria-pressed={big} onClick={() => setBig(!big)}>{big ? <ZoomOut size={24} /> : <ZoomIn size={24} />}</button>}</header>
    <div className={"stage" + (big ? " big" : "")}>{all && f ? <iframe src={f.pages} title={title} /> : <>{s === "load" && <p role="status">Opening...</p>}{f && s !== "fail" && <img key={n} src={f.image + (n ? "&r=" + n : "")} alt={title} referrerPolicy="no-referrer" style={s === "load" ? { opacity: 0, position: "absolute" } : undefined} onLoad={() => setS("ok")} onError={() => setS("fail")} />}
      {s === "fail" && <div className="stack" role="alert"><h3>The picture did not open</h3><p>{f ? "The internet may be weak, or the owner has not shared this file." : "The owner added a folder, not one file."}</p>{f && <button type="button" className="btn" onClick={() => { setS("load"); setN(n + 1); }}>Try again</button>}<a className="btn clear" href={safeLink(link)} target="_blank" rel="noopener noreferrer"><ExternalLink size={20} aria-hidden /> Open in Google Drive</a></div>}</>}</div>
    {s === "ok" && <footer><button type="button" className="btn clear" onClick={() => { setAll(!all); setBig(false); }}>{all ? "Show the picture" : "More than one page? See all"}</button></footer>}</dialog>;
}
