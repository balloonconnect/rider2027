"use client";
import { Eye, FileText } from "lucide-react";
import Link from "next/link";
import { PrivacyForm } from "@/components/forms";
import { Biker } from "@/components/Gate";
import { Row } from "@/components/ui";
export default function Page() {
  return <Biker title="What strangers see" nav>{(r, set) => <><p className="muted">Anyone who scans your sticker and types your number plate sees what is on here.</p>
    {!r.privacy.family && <div className="panel sos"><p><b>Family calls are off.</b> Someone who finds you can only call 112.</p></div>}
    {r.privacy.message && !r.privacy.mobile && <div className="panel amber"><p>Messages are on, so people who message you will still see your number in WhatsApp or SMS.</p></div>}
    <PrivacyForm r={r} set={set} />
    <div className="card"><Row icon={FileText} title="Documents" note="Choose what police or anyone can open" href="/owner/documents" /></div>
    <div className="savebar"><Link className="btn" href={"/s/" + r.code + "?open=1"}><Eye size={20} aria-hidden /> See your page</Link></div></>}</Biker>;
}
