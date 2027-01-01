"use client";
import { Share2, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Biker } from "@/components/Gate";
import { Choice, Modal, Row, Sticker, Toggle } from "@/components/ui";
import { useStore } from "@/lib/store";
const WORDS = { bike: ["Rider hurt?", "Need me?", "அடிபட்டதா?"], car: ["In your way?", "Need me?", "வழி மறைக்கிறதா?"] };
export default function Page() {
  const { newCode, sample, online } = useStore(); const [o, setO] = useState(""); const [fresh, setFresh] = useState(false); const [ask, setAsk] = useState(false); const [note, setNote] = useState(""); const [fail, setFail] = useState(false);
  useEffect(() => { setO(location.origin); setFresh(new URLSearchParams(location.search).has("new")); }, []);
  return <Biker title="My sticker" nav>{(r, set) => { const base = o || "https://ridesafe.com"; const link = `${base}/${r.code}`;
    const share = async () => { try { if (navigator.share) await navigator.share({ title: "RideSafe", url: link }); else { await navigator.clipboard.writeText(link); setNote("Link copied."); } } catch { /* the person closed the share sheet */ } };
    return <>{fresh && online && <div className="panel good"><p><b>Your sticker works.</b><br />Scan it with another phone to see what strangers see.</p></div>}
      <section className="stack"><Sticker words={r.words} colour={r.stickerColour} url={link} link={link.replace(/^https?:\/\//, "")} />{!sample && <button className="btn" disabled={!online} onClick={share}><Share2 size={20} aria-hidden /> Share my page</button>}{note && <p role="status" className="small center">{note}</p>}</section>
      <section className="stack"><h2>Colour and words</h2><div className="grid2">{(["amber", "navy"] as const).map((c) => <button key={c} className="pick" aria-pressed={r.stickerColour === c} onClick={() => set({ stickerColour: c })}>{c === "amber" ? "Amber" : "Navy"}</button>)}</div><div className="stack" role="radiogroup" aria-label="Words on the sticker">{WORDS[r.kind].map((w) => <Choice key={w} on={r.words === w} title={w} onClick={() => set({ words: w })} />)}</div>
        <div className="panel amber"><TriangleAlert aria-hidden /><p><b>This is a test address.</b> Wait for the final website name before you print. Changing the name later means printing new stickers.</p></div></section>
      <section className="stack"><h2>Lost or stolen</h2><div className="card"><Row title="Sticker works" note="Turn off to hide your details" end={<Toggle on={!r.stopped} label="Sticker works" onChange={(v) => set({ stopped: !v })} />} /><Row title="My vehicle is stolen" note="Shows a police warning on your page" end={<Toggle on={r.stolen} label="My vehicle is stolen" onChange={(stolen) => set({ stolen })} />} />{!sample && <Row title="Get a new code" note="The old code stops for good" onClick={() => setAsk(true)} />}</div></section>
      {ask && <Modal title="Replace your code?" onClose={() => setAsk(false)}><p>Code {r.code} will stop working. You will need new stickers.</p><button className="btn sos" onClick={async () => { setFail(false); try { await newCode(); setAsk(false); } catch { setFail(true); } }}>Replace code</button>{fail && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>Not replaced. Check your internet and try again.</p>}<button className="btn quiet" autoFocus onClick={() => setAsk(false)}>Keep my code</button></Modal>}</>; }}</Biker>;
}
