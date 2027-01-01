"use client";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { SAMPLE, type Rider } from "@/lib/data";
import { useStore } from "@/lib/store";
import { Nav, Phone, Top } from "./ui";
/** Biker screens. Shows the sign-up choice when this phone has no rider saved. */
export function Biker({ title, back, nav, end, children }: { title: string; back?: string; nav?: boolean; end?: React.ReactNode; children: (r: Rider, set: (p: Partial<Rider>) => void) => React.ReactNode }) {
  const { ready, rider, setRider, set, full } = useStore();
  if (!ready) return <Phone night><div className="body center muted" role="status">Opening...</div></Phone>;
  if (!rider) return <Phone night><Top title="RideSafe" back="/" /><main className="body"><div className="stack tight"><ShieldCheck size={40} color="var(--act)" aria-hidden /><h1>Nothing saved on this phone</h1><p className="muted">In this test version your details stay in this browser only. Set up your sticker, or look around with sample details.</p></div><div className="stack"><Link className="btn" href="/start">Set up my sticker</Link><button className="btn quiet" onClick={() => set((s) => ({ ...s, rider: structuredClone(SAMPLE) }))}>Look around with a sample</button></div></main></Phone>;
  return <Phone theme={rider.theme} night>{full && <div className="panel sos" role="alert">This phone&apos;s storage is full, so your last change was not saved. Try a smaller photo.</div>}<Top title={title} back={back} end={end} /><main className="body">{children(rider, setRider)}</main>{nav && <Nav />}</Phone>;
}
