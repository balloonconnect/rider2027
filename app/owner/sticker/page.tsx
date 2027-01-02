"use client";
import { Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Biker } from "@/components/Gate";
import { Choice, Modal, Row, Toggle } from "@/components/ui";
import { isTamil, Sticker, WORDS } from "@/components/RealSticker";
import { useStore } from "@/lib/store";
export default function Page() {
  const { newCode, sample, online } = useStore(); const [o, setO] = useState(""); const [fresh, setFresh] = useState(false); const [ask, setAsk] = useState(false); const [note, setNote] = useState(""); const [fail, setFail] = useState(false);
  useEffect(() => { setO(location.origin); setFresh(new URLSearchParams(location.search).has("new")); }, []);
  return <Biker title="My sticker" cols nav>{(r, set) => { const base = o || "https://ridesafe.com"; const link = `${base}/${r.code}`;
    const share = async () => { try { if (navigator.share) await navigator.share({ title: "RideSafe", url: link }); else { await navigator.clipboard.writeText(link); setNote("Link copied."); } } catch { /* the person closed the share sheet */ } };
    return <>{fresh && online && !r.pending && <div className="panel good"><p><b>Your page works.</b><br />Scan the sticker with another phone and type your number plate.</p></div>}
      <section className="stack"><Sticker kind={r.kind === "car" ? "car" : "helmet"} tamil={isTamil(r.words)} /><p className="small muted">All RideSafe stickers have the same QR. The helper reads your number from the vehicle and types it to open your page.</p>{!sample && <button className="btn" disabled={!online} onClick={share}><Share2 size={20} aria-hidden /> Share my page</button>}{note && <p role="status" className="small center">{note}</p>}</section>
      <section className="stack"><h2>Words on the sticker</h2><div className="stack" role="radiogroup" aria-label="Words on the sticker" data-en>{(["en", "ta"] as const).map((l) => <Choice key={l} on={isTamil(r.words) === (l === "ta")} title={WORDS[l].join(" ")} onClick={() => set({ words: WORDS[l][0] })} />)}</div><p className="small muted">We print your next stickers with these words.</p></section>
      <section className="stack"><h2>Lost or stolen</h2><div className="card"><Row title="My page works" note="Turn off to hide your details" end={<Toggle on={!r.stopped} label="My page works" onChange={(v) => set({ stopped: !v })} />} /><Row title="My vehicle is stolen" note="Shows a police warning on your page" end={<Toggle on={r.stolen} label="My vehicle is stolen" onChange={(stolen) => set({ stolen })} />} />{!sample && <Row title="Get a new private link" note="The old link stops. Stickers keep working." onClick={() => setAsk(true)} />}</div></section>
      {ask && <Modal title="Replace your private link?" onClose={() => setAsk(false)}><p>{`The link ending ${r.code} will stop working. Your stickers keep working, because people type your number plate.`}</p><button className="btn sos" onClick={async () => { setFail(false); try { await newCode(); setAsk(false); } catch { setFail(true); } }}>Replace link</button>{fail && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>Not replaced. Check your internet and try again.</p>}<button className="btn quiet" autoFocus onClick={() => setAsk(false)}>Keep my link</button></Modal>}</>; }}</Biker>;
}
