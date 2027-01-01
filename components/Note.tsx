"use client";
import { Phone as PhoneIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { db, type Note as N } from "@/lib/db";
import { Phone, Plate, Top } from "./ui";
/** What the family or owner opens from the link in the message. */
export default function Note({ token }: { token: string }) {
  const [n, setN] = useState<N | null | undefined>(undefined); const [fail, setFail] = useState(false); const [tries, setTries] = useState(0); const [voice, setVoice] = useState("");
  useEffect(() => { let on = true; setFail(false); db.note(token).then((x) => on && setN(x)).catch(() => on && setFail(true)); return () => { on = false; }; }, [token, tries]);
  // Some phones only play sound from a file, not from text inside the page.
  useEffect(() => { if (!n?.voice) return; let u = ""; fetch(n.voice).then((r) => r.blob()).then((b) => { u = URL.createObjectURL(b); setVoice(u); }).catch(() => setVoice(n.voice!)); return () => { if (u) URL.revokeObjectURL(u); }; }, [n]);
  return <Phone night><Top title="RideSafe" /><main className="body">{n === undefined ? <div className="stack" role="status"><h1>{fail ? "The message did not load" : "Opening..."}</h1>{fail && <button className="btn quiet" onClick={() => setTries(tries + 1)}>Try again</button>}</div> : n === null ? <div className="stack tight"><h1>This message is no longer here</h1><p className="muted">Photos and voice notes are deleted after 7 days.</p></div> : <>
    <div className="stack"><Plate n={n.plate} big /><h1>{`Message about ${n.first}'s vehicle`}</h1><p className="muted">{new Date(n.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p></div>
    {n.text && <p className="card pad" style={{ overflowWrap: "anywhere" }}>{n.text}</p>}
    {n.voice && <section className="stack"><h2>Voice note</h2>{voice && <audio controls src={voice} style={{ width: "100%" }} />}</section>}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {n.photo && <section className="stack"><h2>Photo</h2><img src={n.photo} alt="Sent by the person who scanned the sticker" style={{ width: "100%", borderRadius: 16 }} /></section>}
    <a className="panel sos" href="tel:112"><PhoneIcon aria-hidden /><span><b>Emergency? Call 112</b></span></a><p className="small muted">Sent by someone who scanned the RideSafe sticker. We do not check who they are.</p></>}</main></Phone>;
}
