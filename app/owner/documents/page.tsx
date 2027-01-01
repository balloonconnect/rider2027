"use client";
import { BadgeCheck, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { checkDocs, cleanDocs, DocsForm, type Errors } from "@/components/forms";
import { Biker } from "@/components/Gate";
import { Row } from "@/components/ui";
import type { Rider } from "@/lib/data";
import { useStore } from "@/lib/store";
import { today, wa } from "@/lib/util";
function Inner({ rider, save }: { rider: Rider; save: (p: Partial<Rider>) => void }) {
  const { newPoliceCode, sample } = useStore(); const [docs, setDocs] = useState(rider.docs); const [e, setE] = useState<Errors>({}); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const r = { ...rider, docs };
  useEffect(() => { if (new URLSearchParams(location.search).has("police")) document.getElementById("police")?.scrollIntoView(); }, []);
  const done = () => { const x = checkDocs(r); setE(x); if (Object.keys(x).length) { setMsg(""); return setTimeout(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 0); } const d = cleanDocs(r); setDocs(d); save({ docs: d }); setMsg("Saved."); };
  return <><div className="stack tight"><h1>Documents from Google Drive</h1><p className="muted">In Google Drive, open the file, tap Share, choose “Anyone with the link”, then copy the link and paste it here.</p></div>
    {!!rider.planEnds && rider.planEnds < today() && <div className="panel amber"><p><b>Your plan has ended, so documents are hidden.</b> Renew to show them again.</p></div>}
    <DocsForm r={r} set={(p) => { if (p.docs) setDocs(p.docs); setE({}); setMsg(""); }} e={e} />
    <div className="savebar"><button className="btn" onClick={done}>Save documents</button>{msg && <p role="status" className="small">{msg}</p>}</div>
    <div className="cards"><section className="dark stack" id="police"><div className="split"><p style={{ color: "var(--on-dark-muted)" }}>Your police code</p><BadgeCheck color="#FFB020" aria-hidden /></div><p className="bigcode">{rider.policeCode}</p><p className="small" style={{ color: "var(--on-dark-muted)" }}>Keep it private. It is not on your sticker or your QR page.</p>{!sample && <button className="btn" style={{ background: "var(--amber)", color: "#12183A" }} onClick={async () => { setErr(""); try { await newPoliceCode(); } catch { setErr("Not changed. Check your internet and try again."); } }}>Make a new code</button>}{err && <p role="alert" className="small">{err}</p>}</section>
      <section className="stack"><h2>How police use it</h2><ol className="card pad steps"><li>A police officer asks for your papers.</li><li>You open this page and show them the code.</li><li>They scan your sticker, tap “Emergency or help”, type your number plate, then tap “Police: open documents”.</li><li>They type their name, station and your code. Only documents with Police turned on will open.</li><li>Afterwards, tap “Make a new code” so the old code stops working.</li></ol></section>
      <section className="stack"><h2>If you are hurt and cannot talk</h2><div className="card pad stack"><p>Police will not have your code. They can call your family from your sticker page, so share it now with one person you trust.</p>{rider.contacts[0]?.mobile && (sample ? <p className="small muted">On a real account, a button here sends the code to your family on WhatsApp.</p> : <a className="btn quiet" href={wa(rider.contacts[0].mobile, `My RideSafe police code is ${rider.policeCode}. Please keep it private. If I am hurt and police need my papers, they can scan my sticker, tap Police and type this code.`)} target="_blank" rel="noopener noreferrer"><Send size={20} aria-hidden /> Send it to {rider.contacts[0].name.split(" ")[0]} on WhatsApp</a>)}<p className="small muted">If you make a new code later, share it again.</p></div></section>
      <section className="stack"><h2>Who opened your documents</h2><div className="card">{rider.docViews?.length ? rider.docViews.map((v, i) => <Row key={i} title={v.name} note={v.badge} end={<span className="small muted">{new Date(v.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>} />) : <Row title="Nobody yet" note="Police who use your code show here" />}</div></section></div>
    <p className="small muted">A Google Drive link keeps working for anyone who already has it. To stop it, change sharing in Google Drive. Documents stop showing when your yearly plan ends.</p></>;
}
export default function Page() { return <Biker title="Documents" nav>{(r, set) => <Inner rider={r} save={set} />}</Biker>; }
