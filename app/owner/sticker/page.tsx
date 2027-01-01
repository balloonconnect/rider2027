"use client";
import { Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Biker } from "@/components/Gate";
import { Choice, Modal, Row, Sticker, Toggle } from "@/components/ui";
import { commonQR } from "@/lib/data";
import { useStore } from "@/lib/store";
const WORDS = { bike: ["Rider hurt?", "Need me?", "அடிபட்டதா?"], car: ["In your way?", "Need me?", "வழி மறைக்கிறதா?"] };
export default function Page() {
  const { newCode, sample, online } = useStore(); const [o, setO] = useState(""); const [fresh, setFresh] = useState(false); const [ask, setAsk] = useState(false); const [note, setNote] = useState(""); const [fail, setFail] = useState(false);
  useEffect(() => { setO(location.origin); setFresh(new URLSearchParams(location.search).has("new")); }, []);
  return <Biker title="My sticker" cols nav>{(r, set) => { const base = o || "https://ridesafe.com"; const link = `${base}/${r.code}`;
    const share = async () => { try { if (navigator.share) await navigator.share({ title: "RideSafe", url: link }); else { await navigator.clipboard.writeText(link); setNote("Link copied."); } } catch { /* the person closed the share sheet */ } };
    return <>{fresh && online && <div className="panel good"><p><b>Your page works.</b><br />Scan the sticker with another phone and type your number plate.</p></div>}
      <section className="stack"><Sticker words={r.words} colour={r.stickerColour} url={commonQR(base.replace(/^https?:\/\//, ""))} link={base.replace(/^https?:\/\//, "")} /><p className="small muted">All RideSafe stickers have the same QR. The helper types your number plate, {r.plate}, to open your page. On a helmet, the number is printed on the sticker.</p>{!sample && <button className="btn" disabled={!online} onClick={share}><Share2 size={20} aria-hidden /> Share my page</button>}{note && <p role="status" className="small center">{note}</p>}</section>
      <section className="stack"><h2>Colour and words</h2><div className="grid2">{(["amber", "navy"] as const).map((c) => <button key={c} className="pick" aria-pressed={r.stickerColour === c} onClick={() => set({ stickerColour: c })}>{c === "amber" ? "Amber" : "Navy"}</button>)}</div><div className="stack" role="radiogroup" aria-label="Words on the sticker">{WORDS[r.kind].map((w) => <Choice key={w} on={r.words === w} title={w} onClick={() => set({ words: w })} />)}</div></section>
      <section className="stack"><h2>Lost or stolen</h2><div className="card"><Row title="My page works" note="Turn off to hide your details" end={<Toggle on={!r.stopped} label="My page works" onChange={(v) => set({ stopped: !v })} />} /><Row title="My vehicle is stolen" note="Shows a police warning on your page" end={<Toggle on={r.stolen} label="My vehicle is stolen" onChange={(stolen) => set({ stolen })} />} />{!sample && <Row title="Get a new private link" note="The old link stops. Stickers keep working." onClick={() => setAsk(true)} />}</div></section>
      {ask && <Modal title="Replace your private link?" onClose={() => setAsk(false)}><p>The link ending {r.code} will stop working. Your stickers keep working, because people type your number plate.</p><button className="btn sos" onClick={async () => { setFail(false); try { await newCode(); setAsk(false); } catch { setFail(true); } }}>Replace link</button>{fail && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>Not replaced. Check your internet and try again.</p>}<button className="btn quiet" autoFocus onClick={() => setAsk(false)}>Keep my link</button></Modal>}</>; }}</Biker>;
}
