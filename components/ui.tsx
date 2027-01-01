"use client";
import { Logo, Mark } from "./Logo";
import { ArrowLeft, Bike, FileCheck, ChevronRight, CircleUserRound, Eye, FileText, House, MapPin, Package, QrCode, ShoppingBag, Wrench, type LucideIcon, Siren } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import QRCode from "qrcode";
import { useId, useMemo } from "react";
import { LangPick } from "./Translate";
import type { Theme } from "@/lib/data";

export function Phone({ theme = "RideSafe", night, lang, wide, side, children }: { theme?: Theme; night?: boolean; lang?: string; wide?: boolean; side?: React.ReactNode; children: React.ReactNode }) {
  return (<div className={"shade " + (night ? "night" : "")} data-bike={theme}><div className={"phone " + (wide ? "wide " : "") + (side ? "with-side " : "") + (night ? "night " : "") + (lang === "ta" ? "ta" : "")} data-bike={theme} lang={lang}>{side}{side ? <div className="pane">{children}</div> : children}</div></div>);
}
export function Top({ title, back, onBack, end }: { title: string; back?: string; onBack?: () => void; end?: React.ReactNode }) {
  const ic = <ArrowLeft aria-hidden />;
  return (<header className="top">{onBack ? <button className="iconbtn" onClick={onBack} aria-label="Back">{ic}</button> : back ? <Link className="iconbtn" href={back} aria-label="Back">{ic}</Link> : <Mark size={30} colour="var(--ink)" />}<h2>{title}</h2>{end}{!usePathname().startsWith("/admin") && <LangPick />}</header>);
}
type RowProps = { icon?: LucideIcon; title: string; note?: string; href?: string; onClick?: () => void; end?: React.ReactNode; tone?: string; external?: boolean };
export function Row({ icon: I, title, note, href, onClick, end, tone, external }: RowProps) {
  const inner = (<>{I && <I aria-hidden color={tone || "var(--act)"} />}<span className="t"><span className="strong">{title}</span>{note && <span className="small muted">{note}</span>}</span>{end ?? ((href || onClick) && <ChevronRight size={20} color="var(--muted)" aria-hidden />)}</>);
  if (href && (external || /^(tel|mailto|https?|sms):/.test(href))) return <a className="row" href={href} {...(/^http/.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{inner}</a>;
  if (href) return <Link className="row" href={href}>{inner}</Link>;
  if (onClick) return <button className="row" onClick={onClick}>{inner}</button>;
  return <div className="row">{inner}</div>;
}
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" className="toggle" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><i /></button>;
}
export const Pin = ({ label, value, onChange, error, fresh }: { label: string; value: string; onChange: (v: string) => void; error?: string; fresh?: boolean }) => <Field label={label} value={value} onChange={(v) => onChange(v.replace(/\D/g, ""))} error={error} type="password" inputMode="numeric" max={6} autoComplete={fresh ? "new-password" : "current-password"} />;
type FieldProps = { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; error?: string; options?: string[]; inputMode?: "numeric" | "tel" | "email" | "text"; area?: boolean; max?: number; autoComplete?: string; hint?: string; side?: React.ReactNode };
export function Field({ label, value, onChange, type = "text", placeholder, error, options, inputMode, area, max = 120, autoComplete, hint, side }: FieldProps) {
  const id = useId(); const a = { id, value, "aria-invalid": !!error, "aria-describedby": [error && id + "e", hint && id + "h"].filter(Boolean).join(" ") || undefined, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  const box = options ? <select {...a}><option value="">Choose</option>{options.map((o) => <option key={o}>{o}</option>)}</select> : area ? <textarea {...a} placeholder={placeholder} maxLength={max} /> : <input {...a} type={type} placeholder={placeholder} inputMode={inputMode} maxLength={max} autoComplete={autoComplete} />;
  return <div className="field"><label htmlFor={id}>{label}</label>{side ? <div className="withside">{box}{side}</div> : box}{hint && <span className="hint" id={id + "h"}>{hint}</span>}{error && <span className="err" id={id + "e"}>{error}</span>}</div>;
}
export function Choice({ on, title, note, onClick }: { on: boolean; title: string; note?: string; onClick: () => void }) {
  return <button type="button" role="radio" aria-checked={on} className="choice" onClick={onClick}><span><span className="strong" style={{ display: "block" }}>{title}</span>{note && <span className="small muted">{note}</span>}</span></button>;
}
export const Chip = ({ tone, children }: { tone: "good" | "amber" | "off" | "sos"; children: React.ReactNode }) => <span className={"chip " + tone}>{children}</span>;
export const Plate = ({ n, big }: { n: string; big?: boolean }) => <span className={"plate" + (big ? " big" : "")} aria-label={"Number plate " + n}><i aria-hidden>IND</i><b>{n}</b></span>;
export function Avatar({ src, name, size = 72 }: { src?: string; name: string; size?: number }) {
  const st = { width: size, height: size, fontSize: size * 0.36 };
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="avatar" src={src} alt={"Photo of " + name} style={st} /> : <span className="avatar" style={st} aria-hidden>{name.trim().slice(0, 1).toUpperCase() || "?"}</span>;
}
export function QR({ value }: { value: string }) {
  const svg = useMemo(() => {
    const q = QRCode.create(value, { errorCorrectionLevel: value.length > 120 ? "L" : "Q" }); const n = q.modules.size; let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules.get(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
    return { n: n + 4, d };
  }, [value]);
  return <svg viewBox={`0 0 ${svg.n} ${svg.n}`} role="img" aria-label="QR code" shapeRendering="crispEdges"><rect width={svg.n} height={svg.n} fill="#fff" /><path d={svg.d} fill="#12183A" /></svg>;
}
export function Sticker({ words, url, link, colour = "amber" }: { words: string; url: string; link: string; colour?: "amber" | "navy" }) {
  return (<div className={"sticker " + colour}><div className="code"><QR value={url} /></div><div className="words"><div><div className="q">{words}</div><div className="a">Scan me</div></div><div className="pill">{link}</div></div></div>);
}
export function Nav() {
  const p = usePathname();
  const items: [string, string, LucideIcon][] = [["/owner", "Home", House], ["/owner/sticker", "Sticker", QrCode], ["/owner/documents", "Documents", FileText], ["/owner/privacy", "Privacy", Eye], ["/owner/account", "Account", CircleUserRound]];
  return <nav className="nav noprint" aria-label="Main">{items.map(([h, l, I]) => <Link key={h} href={h} aria-current={p === h ? "page" : undefined}><span><I size={22} aria-hidden /></span>{l}</Link>)}</nav>;
}
export function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="back" onClick={onClose} onKeyDown={(e) => e.key === "Escape" && onClose()}><div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}><h2>{title}</h2>{children}</div></div>;
}

/** Same pages as the bottom bar, as a side menu for computers and tablets on their side. */
export function SideNav({ name }: { name: string }) {
  const p = usePathname();
  const items: [string, string, LucideIcon][] = [["/owner", "Home", House], ["/owner/sticker", "My sticker", QrCode], ["/owner/documents", "Documents", FileText], ["/owner/privacy", "Privacy", Eye], ["/owner/vehicles", "My vehicles", Bike], ["/owner/requests", "Contact requests", Siren], ["/owner/papers", "Paper requests", FileCheck], ["/owner/service", "Service", Wrench], ["/owner/ride", "Ride message", MapPin], ["/owner/orders", "My orders", Package], ["/owner/shop", "Order stickers", ShoppingBag], ["/owner/account", "Account", CircleUserRound]];
  return <nav className="side owner-side noprint" aria-label="Main menu"><Link href="/" className="title brand"><Logo on="dark" width={168} /></Link>{items.map(([h, l, I]) => <Link key={h} href={h} aria-current={p === h ? "page" : undefined}><I size={20} aria-hidden />{l}</Link>)}<span style={{ flex: 1 }} /><span className="small" style={{ padding: "8px 14px" }}>{name}</span></nav>;
}
/** Real-size sticker, in millimetres. */
export function RealSticker({ kind, url, link, words, navy }: { kind: string; url: string; link: string; words: string; navy?: boolean }) {
  const ta = /[\u0B80-\u0BFF]/.test(words);
  return <div className={`st st-${kind} ${navy ? "navy" : ""} ${ta ? "ta" : ""}`}><div className="sq"><QR value={url} /></div>{kind !== "small" && <div className="sw"><b>{words}</b><strong>{ta ? "ஸ்கேன் செய்க" : "Scan me"}</strong><span>{link}</span></div>}</div>;
}
