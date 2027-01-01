"use client";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { Rider } from "@/lib/data";
import { reason } from "@/lib/db";
import { useStore } from "@/lib/store";
import { Nav, Phone, Top } from "./ui";
const SAY = { offline: ["amber", "No connection. Changes stay on this phone and are saved when you are back online."], refused: ["sos", "Your last change was not saved. Try a smaller photo or shorter text."], gone: ["amber", "This link does not work. The details were deleted, or a newer private link was made."] } as const;
/** Biker screens. Shows the sign-up choice when this phone has no rider. */
export function Biker({ title, back, nav, end, children }: { title: string; back?: string; nav?: boolean; end?: React.ReactNode; children: (r: Rider, set: (p: Partial<Rider>) => void) => React.ReactNode }) {
  const { ready, rider, setRider, look, problem, sample, old, moveOld, dropOld, asked, open } = useStore(); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  if (!ready) return <Phone night><div className="body center muted" role="status">Opening...</div></Phone>;
  const say = problem && <div className={"panel " + SAY[problem][0]} role="alert"><p>{SAY[problem][1]}</p></div>;
  if (asked) return <Phone night><Top title="RideSafe" /><main className="body"><div className="stack tight"><h1>Open different details?</h1><p className="muted">This phone is already set up for {rider?.name || "someone"}. If you continue, it will show the details in the new link instead. Save the private link for {rider?.name || "the current details"} first, or they cannot be opened again.</p></div><div className="stack"><button className="btn" onClick={() => open(false)}>Keep {rider?.name || "current details"}</button><button className="btn quiet" onClick={() => open(true)}>Open the new link</button></div></main></Phone>;
  if (!rider && old) return <Phone night><Top title="RideSafe" back="/" /><main className="body"><div className="stack tight"><ShieldCheck size={40} color="var(--act)" aria-hidden /><h1>Save your details online?</h1><p className="muted">{old.name}, {old.plate} is saved only in this browser. Move it to the RideSafe database so your sticker works on every phone. Your code {old.code} stays the same.</p></div>
    {err && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>{err}</p>}<div className="stack"><button className="btn" disabled={busy} onClick={async () => { setBusy(true); setErr(""); try { await moveOld(); } catch (e) { setErr(reason(e)); } setBusy(false); }}>{busy ? "Saving..." : "Save online"}</button><button className="btn quiet" disabled={busy} onClick={dropOld}>Delete them from this phone</button></div></main></Phone>;
  if (!rider) return <Phone night><Top title="RideSafe" back="/" /><main className="body">{say}<div className="stack tight"><ShieldCheck size={40} color="var(--act)" aria-hidden /><h1>Nothing on this phone yet</h1><p className="muted">Already have a sticker? Open your private link on this phone. New here? Set up your sticker, or look around with sample details.</p></div><div className="stack"><Link className="btn" href="/start">Set up my sticker</Link><button className="btn quiet" onClick={look}>Look around with a sample</button></div></main></Phone>;
  return <Phone theme={rider.theme} night>{sample && <div className="banner">Sample details. Nothing here is saved online. <Link href="/start" style={{ textDecoration: "underline" }}>Set up mine</Link></div>}<Top title={title} back={back} end={end} /><main className="body">{say}{children(rider, setRider)}</main>{nav && <Nav />}</Phone>;
}
