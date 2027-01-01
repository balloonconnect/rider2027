"use client";
import { ExternalLink, Lock } from "lucide-react";
import { useState } from "react";
import { Biker } from "@/components/Gate";
import { Field, Row } from "@/components/ui";
import type { Rider } from "@/lib/data";
import { safeLink } from "@/lib/util";
function Inner({ r, set }: { r: Rider; set: (p: Partial<Rider>) => void }) {
  const [v, setV] = useState(r.docsLink); const [m, setM] = useState(""); const [bad, setBad] = useState("");
  const save = () => { const u = safeLink(v); if (v.trim() && (!u || !/^(drive|docs)\.google\.com$/.test(new URL(u).hostname))) return setBad("Paste a Google Drive link."); set({ docsLink: u }); setM(u ? "Saved." : "Link removed."); setBad(""); };
  return <><div className="stack tight"><h1>Your papers, in your Drive</h1><p className="muted">Keep your licence, RC and insurance in one Google Drive folder. Paste its link here.</p></div><div className="stack"><Field label="Google Drive folder link" value={v} onChange={(x) => { setV(x); setM(""); setBad(""); }} error={bad} placeholder="https://drive.google.com/..." max={300} /><button className="btn" onClick={save}>Save</button>{m && <p role="status" className="small center">{m}</p>}</div>
    {r.docsLink && <div className="card"><Row icon={ExternalLink} title="Open my folder" href={r.docsLink} /></div>}
    <div className="panel act"><Lock aria-hidden /><p><b>Never shown to strangers.</b><br />Police or a hospital can ask you on WhatsApp. Share the folder from Google Drive only if you agree, and remove access after.</p></div></>;
}
export default function Page() { return <Biker title="Documents" back="/app">{(r, set) => <Inner r={r} set={set} />}</Biker>; }
