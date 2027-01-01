"use client";
import { BadgeCheck } from "lucide-react";
import { useState } from "react";
import { checkDocs, cleanDocs, DocsForm, type Errors } from "@/components/forms";
import { Biker } from "@/components/Gate";
import { Row } from "@/components/ui";
import type { Rider } from "@/lib/data";
import { useStore } from "@/lib/store";
function Inner({ rider, save }: { rider: Rider; save: (p: Partial<Rider>) => void }) {
  const { newPoliceCode, sample } = useStore(); const [docs, setDocs] = useState(rider.docs); const [e, setE] = useState<Errors>({}); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const r = { ...rider, docs };
  const done = () => { const x = checkDocs(r); setE(x); if (Object.keys(x).length) { setMsg(""); return setTimeout(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 0); } const d = cleanDocs(r); setDocs(d); save({ docs: d }); setMsg("Saved."); };
  return <><div className="stack tight"><h1>Documents from Google Drive</h1><p className="muted">In Google Drive, open the file, tap Share, choose “Anyone with the link”, then copy the link and paste it here.</p></div>
    <DocsForm r={r} set={(p) => { if (p.docs) setDocs(p.docs); setE({}); setMsg(""); }} e={e} />
    <div className="savebar"><button className="btn" onClick={done}>Save documents</button>{msg && <p role="status" className="small">{msg}</p>}</div>
    <div className="cards"><section className="dark stack"><div className="split"><p style={{ color: "var(--on-dark-muted)" }}>Your police code</p><BadgeCheck color="#FFB020" aria-hidden /></div><p className="bigcode">{rider.policeCode}</p><p className="small" style={{ color: "var(--on-dark-muted)" }}>Show this only to a police officer. They scan your sticker, tap Police and type it.</p>{!sample && <button className="btn" style={{ background: "var(--amber)", color: "#12183A" }} onClick={async () => { setErr(""); try { await newPoliceCode(); } catch { setErr("Not changed. Check your internet and try again."); } }}>Make a new code</button>}{err && <p role="alert" className="small">{err}</p>}</section>
      <section className="stack"><h2>Who opened your documents</h2><div className="card">{rider.docViews?.length ? rider.docViews.map((v, i) => <Row key={i} title={v.name} note={v.badge} end={<span className="small muted">{new Date(v.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>} />) : <Row title="Nobody yet" note="Police who use your code show here" />}</div></section></div>
    <p className="small muted">A Google Drive link keeps working for anyone who already has it. To stop it, change sharing in Google Drive. Documents need an active plan to show on your QR page.</p></>;
}
export default function Page() { return <Biker title="Documents" nav>{(r, set) => <Inner rider={r} save={set} />}</Biker>; }
