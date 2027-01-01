"use client";
import { Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Biker } from "@/components/Gate";
import { Choice, Modal, Row, Sticker, Toggle } from "@/components/ui";
import { KeepLink } from "@/components/PrivateLink";
import { reason } from "@/lib/db";
import { useStore } from "@/lib/store";
const WORDS = { bike: ["Rider hurt?", "Need me?", "அடிபட்டதா?"], car: ["In your way?", "Need me?", "வழி மறைக்கிறதா?"] };
export default function Page() {
  const [o, setO] = useState(""); const [fresh, setFresh] = useState(false); const [ask, setAsk] = useState(false); const [note, setNote] = useState(""); const [err, setErr] = useState(""); const { kept, sample, replaceCode } = useStore();
  useEffect(() => { setO(location.origin); setFresh(new URLSearchParams(location.search).has("new")); }, []);
  return <Biker title="My sticker" nav>{(r, set) => { const link = `${o || "https://ridesafe.com"}/${r.code}`; const host = (o || "https://ridesafe.com").replace(/^https?:\/\//, "");
    const share = async () => { try { if (navigator.share) await navigator.share({ title: "RideSafe page", url: link }); else { await navigator.clipboard.writeText(link); setNote("Link copied."); } } catch { /* the person closed the share sheet */ } };
    return <>{fresh && <div className="panel good"><p><b>Your sticker is ready.</b><br />Scan it below with another phone to see your page.</p></div>}
      {!kept && !sample && <div className="panel amber stack"><p><b>Save your private link now.</b> There is no login. This link is the only way to open your details on another phone, or if this phone is lost.</p><KeepLink /></div>}
      <section className="stack"><h2>Sticker design</h2><Sticker words={r.words} colour={r.stickerColour} url={link} link={`${host}/${r.code}`} /><div className="grid2">{(["amber", "navy"] as const).map((c) => <button key={c} className="pick" aria-pressed={r.stickerColour === c} onClick={() => set({ stickerColour: c })}>{c === "amber" ? "Amber" : "Navy"}</button>)}</div><div className="stack" role="radiogroup" aria-label="Words on the sticker">{WORDS[r.kind].map((w) => <Choice key={w} on={r.words === w} title={w} onClick={() => set({ words: w })} />)}</div>
        <button className="btn" onClick={share}><Share2 size={20} aria-hidden /> Share my page</button>{note && <p role="status" className="small center">{note}</p>}<p className="small muted">Anyone who scans this sees what you chose to show. You can change or stop it at any time.</p></section>
      <section className="stack"><h2>Lost or stolen</h2><div className="card"><Row title="Sticker works" note="Turn off to hide your details" end={<Toggle on={!r.stopped} label="Sticker works" onChange={(v) => set({ stopped: !v })} />} /><Row title="My vehicle is stolen" note="Shows a police warning on your page" end={<Toggle on={r.stolen} label="My vehicle is stolen" onChange={(stolen) => set({ stolen })} />} /><Row title="Get a new code" note="The old code stops for good" onClick={() => setAsk(true)} /></div></section>
      {ask && <Modal title="Replace your code?" onClose={() => setAsk(false)}><p>Code {r.code} will stop working. You will need new stickers.</p>{err && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>{err}</p>}<button className="btn sos" onClick={async () => { setErr(""); try { await replaceCode(); setAsk(false); } catch (e) { setErr(reason(e)); } }}>Replace code</button><button className="btn quiet" autoFocus onClick={() => setAsk(false)}>Keep my code</button></Modal>}</>; }}</Biker>;
}
