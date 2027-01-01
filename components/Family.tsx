"use client";
import { useCallback, useEffect, useState } from "react";
import { db, type Ask } from "@/lib/db";
import AlertSwitch from "./AlertSwitch";
import { AskCard } from "./Requests";
import { Phone, Plate, Top } from "./ui";
/** A family contact's own private page. */
export default function Family({ token }: { token: string }) {
  const [d, setD] = useState<{ first: string; plate: string; requests: Ask[] } | null | undefined>(undefined); const [fail, setFail] = useState(false);
  const load = useCallback(() => db.familyPage(token).then((x) => { setD(x); setFail(false); }).catch(() => setFail(true)), [token]);
  useEffect(() => { load(); const i = setInterval(() => document.visibilityState === "visible" && load(), 20000); return () => clearInterval(i); }, [load]);
  return <Phone night><Top title="RideSafe" /><main className="body">{d === undefined ? <div className="stack" role="status"><h1>{fail ? "The page did not load" : "Opening..."}</h1>{fail && <button className="btn quiet" onClick={load}>Try again</button>}</div> : d === null ? <div className="stack tight"><h1>This link does not work now</h1><p className="muted">Ask the vehicle owner for a new link.</p></div> : <>
    <div className="stack"><Plate n={d.plate} big /><h1>{`You are an emergency contact for ${d.first}`}</h1><p className="muted">{`If someone scans ${d.first}'s sticker and needs you, this phone can tell you. Keep this page private.`}</p></div><AlertSwitch save={(s) => db.familyPush(token, s)} />
    <section className="stack"><h2>Last 7 days</h2>{d.requests.length ? d.requests.map((a) => <AskCard plate key={a.id} a={a} />) : <p className="muted">Nobody has asked. That is good news.</p>}</section></>}</main></Phone>;
}
