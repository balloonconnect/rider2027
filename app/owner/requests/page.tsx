"use client";
import { Send } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import AlertSwitch from "@/components/AlertSwitch";
import { Biker } from "@/components/Gate";
import { AskCard } from "@/components/Requests";
import { Chip, Modal } from "@/components/ui";
import type { Rider } from "@/lib/data";
import { db, type MyAsks } from "@/lib/db";
import { useStore } from "@/lib/store";
import { wa } from "@/lib/util";
function Inner({ r }: { r: Rider }) {
  const { key, sample, refresh } = useStore(); const [d, setD] = useState<MyAsks | null>(null); const [fail, setFail] = useState(false); const [busy, setBusy] = useState(false); const [ask, setAsk] = useState<{ id: string; what: "delete" | "block" } | null>(null); const [link, setLink] = useState<Record<string, string>>({});
  const load = useCallback(async () => { if (!key) return; try { setD(await db.myAsks(key)); setFail(false); } catch { setFail(true); } }, [key]);
  useEffect(() => { load(); const i = setInterval(() => document.visibilityState === "visible" && load(), 20000); return () => clearInterval(i); }, [load]);
  // Links are made first, so WhatsApp opens on the tap.
  const people = r.contacts.map((c) => c.mobile).join(); useEffect(() => { if (!key) return; people.split(",").forEach((m) => db.familyLink(key, m).then((t) => setLink((x) => ({ ...x, [m]: `${location.origin}/family/${t}` }))).catch(() => {})); }, [key, people]);
  const act = async (id: string, what: "Done" | "delete" | "block") => { setBusy(true); try { setD(await db.myAsk(key, id, what)); refresh().catch(() => {}); } catch { setFail(true); } setBusy(false); };
  if (sample) return <p className="muted">On a real account, people who ask to reach your family show here, with the time, reason and location if they shared it.</p>;
  return <><section className="stack"><h2>Alerts</h2><p className="muted">Get a phone alert when someone asks to reach you.</p>{d && d.phones > 0 && <p><Chip tone="good">{`On for ${d.phones} phone${d.phones > 1 ? "s" : ""}`}</Chip></p>}<AlertSwitch save={(s) => db.savePush(key, s)} done={load} /></section>
    <section className="stack"><div><h2>Family alerts</h2><p className="small muted">Send each person their private link. They open it and turn on alerts.</p></div><div className="card">{r.contacts.map((c) => <div className="row" key={c.mobile}><span className="t"><span className="strong">{c.name}</span><span className="small muted">{d?.family.includes(c.mobile) ? "Alerts are on" : "Alerts are not on yet"}</span></span>{link[c.mobile] && <a className="callbtn wa" href={wa(c.mobile, `Please open this link and turn on alerts. If someone scans my RideSafe sticker and needs you, your phone will tell you. Keep this link private: ${link[c.mobile]}`)} target="_blank" rel="noopener noreferrer" aria-label={"Send link to " + c.name}><Send size={18} aria-hidden /> Send link</a>}</div>)}</div></section>
    <section className="stack"><h2>Contact requests</h2>{fail && <p className="panel sos" role="alert">This did not load. Check your internet.</p>}{!d ? <p className="muted" role="status">Opening...</p> : !d.requests.length ? <p className="muted">Nobody has asked yet.</p> : <div className="cards">{d.requests.map((a) => <AskCard key={a.id} a={a} busy={busy} act={(w) => w === "Done" ? act(a.id, w) : setAsk({ id: a.id, what: w })} />)}</div>}</section>
    {ask && <Modal title={ask.what === "block" ? "Block this person?" : "Delete this request?"} onClose={() => setAsk(null)}><p>{ask.what === "block" ? "Their browser cannot open your page for 30 days. They can still call 112. Our admin is told." : "It cannot be undone."}</p><button className="btn sos" onClick={() => { act(ask.id, ask.what); setAsk(null); }}>{ask.what === "block" ? "Block" : "Delete"}</button><button className="btn quiet" autoFocus onClick={() => setAsk(null)}>Cancel</button></Modal>}</>;
}
export default function Page() { return <Biker title="Contact requests" back="/owner">{(r) => <Inner r={r} />}</Biker>; }
