"use client";
import { Share2, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Biker } from "@/components/Gate";
import { Choice, Modal, QR, Row, Sticker, Toggle } from "@/components/ui";
import { publicView } from "@/lib/data";
import { shareLink } from "@/lib/share";
import { newCode } from "@/lib/util";
const WORDS = { bike: ["Rider hurt?", "Need me?", "அடிபட்டதா?"], car: ["In your way?", "Need me?", "வழி மறைக்கிறதா?"] };
export default function Page() {
  const [o, setO] = useState(""); const [fresh, setFresh] = useState(false); const [ask, setAsk] = useState(false); const [note, setNote] = useState("");
  useEffect(() => { setO(location.origin); setFresh(new URLSearchParams(location.search).has("new")); }, []);
  return <Biker title="My sticker" nav>{(r, set) => { const link = shareLink(o || "https://ridesafe.com", publicView(r)); const host = (o || "https://ridesafe.com").replace(/^https?:\/\//, "");
    const share = async () => { try { if (navigator.share) await navigator.share({ title: "RideSafe test page", url: link }); else { await navigator.clipboard.writeText(link); setNote("Link copied."); } } catch { /* the person closed the share sheet */ } };
    return <>{fresh && <div className="panel good"><p><b>Your sticker is ready to test.</b><br />Scan the test QR below with another phone.</p></div>}
      <section className="stack"><h2>Sticker design</h2><Sticker words={r.words} colour={r.stickerColour} url={`${o || "https://ridesafe.com"}/${r.code}`} link={`${host}/${r.code}`} /><div className="grid2">{(["amber", "navy"] as const).map((c) => <button key={c} className="pick" aria-pressed={r.stickerColour === c} onClick={() => set({ stickerColour: c })}>{c === "amber" ? "Amber" : "Navy"}</button>)}</div><div className="stack" role="radiogroup" aria-label="Words on the sticker">{WORDS[r.kind].map((w) => <Choice key={w} on={r.words === w} title={w} onClick={() => set({ words: w })} />)}</div>
        <div className="panel amber"><TriangleAlert aria-hidden /><p><b>Do not put this design on a vehicle yet.</b> Until the database is added, its code opens your page on this phone only.</p></div></section>
      <section className="stack"><h2>Test QR</h2><p className="muted">This one opens your page on any phone. Your details are inside the QR itself, without your photo.</p><div className="card pad" style={{ background: "#fff", maxWidth: 340, width: "100%", margin: "0 auto" }}><QR value={link} /></div><button className="btn" onClick={share}><Share2 size={20} aria-hidden /> Share test page</button>{note && <p role="status" className="small center">{note}</p>}<p className="small muted">Anyone with this link or QR can see what you chose to show. It cannot be taken back.</p></section>
      <section className="stack"><h2>Lost or stolen</h2><div className="card"><Row title="Sticker works" note="Turn off to hide your details" end={<Toggle on={!r.stopped} label="Sticker works" onChange={(v) => set({ stopped: !v })} />} /><Row title="My vehicle is stolen" note="Shows a police warning on your page" end={<Toggle on={r.stolen} label="My vehicle is stolen" onChange={(stolen) => set({ stolen })} />} /><Row title="Get a new code" note="The old code stops for good" onClick={() => setAsk(true)} /></div></section>
      {ask && <Modal title="Replace your code?" onClose={() => setAsk(false)}><p>Code {r.code} will stop working. You will need new stickers.</p><button className="btn sos" onClick={() => { set({ code: newCode(), stopped: false }); setAsk(false); }}>Replace code</button><button className="btn quiet" autoFocus onClick={() => setAsk(false)}>Keep my code</button></Modal>}</>; }}</Biker>;
}
