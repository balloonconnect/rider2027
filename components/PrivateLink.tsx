"use client";
import { KeyRound } from "lucide-react";
import { useState } from "react";
import { useStore } from "@/lib/store";
/** Share or copy the private link. Without it, details cannot be opened on a new phone. */
export function KeepLink({ quiet }: { quiet?: boolean }) {
  const { link, keep } = useStore(); const [note, setNote] = useState("");
  const go = async () => {
    try { if (navigator.share) await navigator.share({ title: "My RideSafe private link", text: "My RideSafe private link. Keep it secret.", url: link() }); else { await navigator.clipboard.writeText(link()); setNote("Link copied. Paste it somewhere safe."); } keep(); }
    catch (e) { if ((e as Error).name !== "AbortError") setNote("Could not open sharing. Try again."); }
  };
  return <><button className={"btn" + (quiet ? " quiet" : "")} onClick={go}><KeyRound size={20} aria-hidden /> Save my private link</button>{note && <p role="status" className="small center">{note}</p>}</>;
}
