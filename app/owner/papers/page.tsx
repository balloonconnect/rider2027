"use client";
import { FileText } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Biker } from "@/components/Gate";
import { PaperCard } from "@/components/Papers";
import { Row } from "@/components/ui";
import { db, type PaperAsk } from "@/lib/db";
import { useStore } from "@/lib/store";
function Inner({ vehicle }: { vehicle?: string }) {
  const { key, sample, refresh } = useStore(); const [l, setL] = useState<PaperAsk[] | null>(null); const [fail, setFail] = useState(false); const load = useCallback(async () => { if (!key) return; try { setL(await db.myPapers(key)); setFail(false); } catch { setFail(true); } }, [key]);
  useEffect(() => { setL(null); load(); const i = setInterval(() => document.visibilityState === "visible" && load(), 20000); return () => clearInterval(i); }, [load, vehicle]);
  if (sample) return <p className="muted">On a real account, people who ask to see your papers show here. You allow or refuse each one.</p>;
  return <><p className="muted">Police, a hospital or someone else can ask to see your papers after a scan. Nothing opens until you, or RideSafe for papers you share with police, allow it.</p>{fail && <p className="panel sos" role="alert">This did not load. Check your internet.</p>}
    {!l ? !fail && <p className="muted" role="status">Opening...</p> : l.length ? <div className="cards">{l.map((q) => <PaperCard key={q.id + q.status} q={q} answer={async (d) => { setL(await db.myPaper(key, q.id, d)); refresh().catch(() => {}); }} />)}</div> : <p className="muted">Nobody has asked yet.</p>}
    <div className="card"><Row icon={FileText} title="Documents" note="Add Google Drive links and choose who can open them" href="/owner/documents" /></div></>;
}
export default function Page() { return <Biker title="Paper requests" back="/owner">{(r) => <Inner vehicle={r.vehicleId} />}</Biker>; }
