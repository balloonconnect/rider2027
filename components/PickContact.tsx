"use client";
import { BookUser } from "lucide-react";
import { useEffect, useState } from "react";
import { mobile10, showMobile } from "@/lib/util";
import { Modal, Row } from "./ui";
type Picker = { select: (p: string[], o: { multiple: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]> };
/** Opens the phone's own contact list. Only the person who is chosen is shared with us. */
export default function PickContact({ onPick }: { onPick: (name: string, mobile: string) => void }) {
  const [touch, setTouch] = useState(false); const [note, setNote] = useState(""); const [many, setMany] = useState<{ name: string; list: string[] } | null>(null);
  useEffect(() => { setTouch(matchMedia("(pointer:coarse)").matches || "contacts" in navigator); }, []);
  if (!touch) return null;
  const go = async () => {
    const c = (navigator as unknown as { contacts?: Picker }).contacts; if (!c?.select) return setNote("This browser cannot open your contact list. It works in Chrome on Android phones. On an iPhone, please type the number.");
    try { const [x] = await c.select(["name", "tel"], { multiple: false }); if (!x) return; const name = (x.name?.[0] || "").trim().slice(0, 40); const list = [...new Set((x.tel || []).map(mobile10).filter(Boolean))]; if (!list.length) return setNote("This contact has no Indian mobile number."); if (list.length === 1) onPick(name, list[0]); else setMany({ name, list }); }
    catch { setNote("Your contact list did not open. Please type the number."); }
  };
  return <><button type="button" className="pickbtn" onClick={go} aria-label="Choose from my phone contacts" title="Choose from my phone contacts"><BookUser size={24} aria-hidden /></button>
    {note && <Modal title="Phone contacts" onClose={() => setNote("")}><p>{note}</p><button type="button" className="btn" autoFocus onClick={() => setNote("")}>OK</button></Modal>}
    {many && <Modal title="Which number?" onClose={() => setMany(null)}><div className="card">{many.list.map((m) => <Row key={m} title={showMobile(m)} onClick={() => { onPick(many.name, m); setMany(null); }} />)}</div></Modal>}</>;
}
