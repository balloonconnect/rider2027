"use client";
import { Bike, CalendarClock, Languages, LayoutDashboard, LogOut, Package, QrCode, RefreshCw, ShieldCheck, Tag, UserCog, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { auth, loadAdmin, setOrderStatus, setStopped, googleButton, type AdminData, type AdminOrder, type AdminRider } from "@/lib/admin";
import { BIKES, CARS, COLOURS, coloursFor, PRICES, SIZES } from "@/lib/data";
import { daysTo, rupees, showDate, showMobile } from "@/lib/util";
import { Chip, Modal, Phone, Plate, Top } from "./ui";

const NAV: [string, string, LucideIcon][] = [["overview", "Overview", LayoutDashboard], ["riders", "Riders", Users], ["renewals", "Renewals", CalendarClock], ["scans", "Scans", QrCode], ["orders", "Orders", Package], ["vehicles", "Vehicles and colours", Bike], ["prices", "Plans and prices", Tag], ["languages", "Languages", Languages], ["team", "Team", UserCog]];
const STATUS = ["New", "Printing", "Posted", "Delivered"];
const state = (r: AdminRider): [string, "good" | "sos" | "amber"] => (r.stolen ? ["Stolen", "sos"] : r.stopped ? ["Stopped", "sos"] : daysTo(r.ends) < 0 ? ["Plan ended", "amber"] : ["Working", "good"]);
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const Table = ({ head, rows, empty = "Nothing here yet." }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) => <div className="tablewrap" tabIndex={0} role="region" aria-label="Table"><table><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.length ? rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>) : <tr><td colSpan={head.length}>{empty}</td></tr>}</tbody></table></div>;


type Step = "opening" | "out" | "denied" | "failed" | "in";
/** The page only decides what to show. The database checks the Google account again on every request. */
export default function Admin({ section }: { section: string }) {
  const [step, setStep] = useState<Step>("opening"); const [email, setEmail] = useState(""); const [data, setData] = useState<AdminData | null>(null); const [msg, setMsg] = useState(""); const [tries, setTries] = useState(0); const btn = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    try {
      const { data: s } = await auth().auth.getSession(); if (!s.session) { setData(null); return setStep("out"); }
      setEmail(s.session.user.email || ""); setData(await loadAdmin()); setStep("in");
    } catch (e) { setData(null); setStep(/not_admin|permission denied/.test(String(e)) ? "denied" : "failed"); }
  }, []);
  useEffect(() => {
    load(); const { data: l } = auth().auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") { setData(null); setStep("out"); } }); return () => l.subscription.unsubscribe();
  }, [load]);
  useEffect(() => {
    if (step !== "out" || !btn.current) return;
    googleButton(btn.current, () => { setMsg(""); setStep("opening"); load(); }, () => { setMsg("Google sign-in did not finish. Try again."); setTries((n) => n + 1); }).catch(() => setMsg("Google's button did not load. Check your internet, then reload this page."));
  }, [step, load, tries]);
  const out = async () => { await auth().auth.signOut({ scope: "local" }); setData(null); setStep("out"); };
  if (step === "in" && data) return <Panel section={section} data={data} email={email} reload={load} out={out} />;
  return <Phone><Top title="RideSafe admin" back="/" /><main className="body"><div className="stack tight" role="status"><ShieldCheck size={40} color="var(--act)" aria-hidden />
    <h1>{step === "opening" ? "Opening..." : step === "denied" ? "This account cannot open admin" : step === "failed" ? "Admin did not load" : "Sign in"}</h1>
    <p className="muted">{step === "denied" ? `You signed in as ${email}. Use the owner's Google account.` : step === "failed" ? "Check your internet and try again." : step === "out" ? "Only the owner's Google account can open this." : ""}</p></div>
    {msg && <p className="panel sos" role="alert">{msg}</p>}
    {step === "out" && <div ref={btn} style={{ minHeight: 44, colorScheme: "light" }} />}
    {step === "denied" && <button className="btn" onClick={out}>Use another account</button>}
    {step === "failed" && <div className="stack"><button className="btn" onClick={load}>Try again</button><button className="btn quiet" onClick={out}>Sign out</button></div>}</main></Phone>;
}

function Panel({ section, data, email, reload, out }: { section: string; data: AdminData; email: string; reload: () => Promise<void>; out: () => void }) {
  const [q, setQ] = useState(""); const [open, setOpen] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [brand, setBrand] = useState("Royal Enfield"); const [model, setModel] = useState("Super Meteor 650");
  const { riders, orders, scans } = data; const one = riders.find((r) => r.id === open); const title = NAV.find((x) => x[0] === section)![1]; const has = (...a: string[]) => a.join(" ").toLowerCase().includes(q.trim().toLowerCase());
  const act = async (f: () => Promise<unknown>) => { setBusy(true); setErr(""); try { await f(); await reload(); } catch { setErr("That change was not saved. Check your internet and try again."); } setBusy(false); };
  const soon = riders.filter((r) => daysTo(r.ends) <= 30).sort((a, b) => a.ends.localeCompare(b.ends)); const todo = orders.filter((o) => ["New", "Printing"].includes(o.status)); const week = scans.filter((s) => Date.now() - new Date(s.at).getTime() < 7 * 86400000).length;
  const all: Record<string, string[]> = { ...BIKES, ...Object.fromEntries(Object.entries(CARS).map(([k, v]) => [k in BIKES ? k + " cars" : k, v])) };
  const orderTable = (list: AdminOrder[], empty = "No orders yet.") => <Table head={["Order", "Rider", "Items", "Send to", "Date", "Total", "Status"]} empty={empty} rows={list.map((o) => [o.id, <>{o.name}<br /><span className="muted">{o.plate}</span></>, o.items, o.address, showDate(o.at), rupees(o.total), <select key={o.id} disabled={busy} aria-label={"Status of " + o.id} className="search" style={{ width: 130 }} value={o.status} onChange={(e) => act(() => setOrderStatus(o.id, e.target.value))}>{STATUS.map((s) => <option key={s}>{s}</option>)}</select>])} />;
  return <><div className="admin">
    <nav className="side" aria-label="Admin"><p className="title grow" style={{ flex: "none", color: "#fff", display: "flex", gap: 10, padding: "4px 12px 20px" }}><ShieldCheck color="#FFB020" aria-hidden /> RideSafe</p>{NAV.map(([k, l, I]) => <Link key={k} href={k === "overview" ? "/admin" : "/admin/" + k} aria-current={section === k ? "page" : undefined}><I size={20} aria-hidden />{l}</Link>)}
      <span className="grow" style={{ flex: 1 }} /><span className="who small" style={{ padding: "8px 14px", overflowWrap: "anywhere" }}>{email}</span><button onClick={out} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, padding: "0 14px", color: "#fff", whiteSpace: "nowrap" }}><LogOut size={20} aria-hidden /> Sign out</button></nav>
    <main className="main"><div className="bar"><h1>{title}</h1>{["riders", "orders"].includes(section) && <input className="search" type="search" aria-label="Search" placeholder="Search name, plate or code" value={q} onChange={(e) => setQ(e.target.value)} />}<button className="btn mini plain" disabled={busy} onClick={() => act(async () => {})}><RefreshCw size={16} aria-hidden /> Refresh</button></div>
      {err && <p className="panel sos" role="alert">{err}</p>}
      {section === "overview" && <><div className="tablewrap"><table><tbody>{([["Riders", data.rider_count, "riders"], ["Plans ending in 30 days", soon.filter((r) => daysTo(r.ends) >= 0).length, "renewals"], ["Orders to print or post", todo.length, "orders"], ["Scans in the last 7 days", week, "scans"]] as const).map(([a, b, c]) => <tr key={a}><td style={{ width: "50%" }}>{a}</td><td className="title">{b}</td><td style={{ textAlign: "right" }}><Link className="btn mini quiet" style={{ display: "inline-flex" }} href={"/admin/" + c} aria-label={"Open " + a}>Open</Link></td></tr>)}</tbody></table></div><section className="stack"><h2>Orders to pack</h2>{orderTable(todo, "Nothing to pack.")}</section></>}
      {section === "riders" && <><Table head={["Rider", "Number plate", "Vehicle", "Joined", "Plan until", "Scans", "Sticker", ""]} empty={q ? "No rider matches that search." : "No riders yet. They show here after sign-up."} rows={riders.filter((r) => has(r.name, r.plate, r.plate.replace(/ /g, ""), r.code, r.mobile, r.area, r.vehicle)).map((r) => [r.name, r.plate, r.vehicle, showDate(r.joined), showDate(r.ends), r.scans, <Chip key="c" tone={state(r)[1]}>{state(r)[0]}</Chip>, <button key="b" className="btn mini plain" aria-label={"Open " + r.name} onClick={() => setOpen(r.id)}>Open</button>])} />{data.rider_count > riders.length && <p className="small muted">Showing the newest {riders.length} of {data.rider_count} riders.</p>}</>}
      {section === "renewals" && <><p className="muted">Plans ending in the next 30 days, or already ended. Call 112, family and medical details keep working after a plan ends.</p><Table head={["Rider", "Mobile", "Ends", "Time left"]} empty="No plans are ending soon." rows={soon.map((r) => { const k = daysTo(r.ends); return [r.name, showMobile(r.mobile), showDate(r.ends), <Chip key="c" tone={k < 0 ? "sos" : "amber"}>{k < 0 ? "Ended" : k === 0 ? "Today" : k + " days"}</Chip>]; })} /></>}
      {section === "scans" && <><p className="muted">Each time a sticker page is opened, counted once a minute. We do not record who scanned or where.</p><Table head={["When", "Rider", "Number plate", "Code"]} empty="No scans yet." rows={scans.map((s) => [when(s.at), s.name, s.plate, s.code])} /></>}
      {section === "orders" && orderTable(orders.filter((o) => has(o.name, o.plate, o.id, o.address)), q ? "No order matches that search." : "No orders yet.")}
      {section === "vehicles" && <><div className="bar" style={{ justifyContent: "flex-start" }}><label className="field" style={{ flex: "0 1 260px" }}><span>Brand</span><select value={brand} onChange={(e) => { setBrand(e.target.value); setModel(all[e.target.value][0]); }}>{Object.keys(all).map((b) => <option key={b}>{b}</option>)}</select></label><label className="field" style={{ flex: "0 1 260px" }}><span>Model</span><select value={model} onChange={(e) => setModel(e.target.value)}>{all[brand].map((m) => <option key={m}>{m}</option>)}</select></label></div><Table head={["Colour", "Shade", "App colours"]} rows={coloursFor(model).map((c) => [c.name, <span key="s" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}><i style={{ width: 28, height: 28, borderRadius: "50%", background: c.hex, boxShadow: "0 0 0 1px var(--muted)" }} />{c.hex}</span>, <span key="t" data-bike={c.theme} className="btn mini" style={{ width: "auto", display: "inline-flex" }}>{c.theme === "Silver" ? "Grey" : c.theme}</span>])} /><p className="small muted">{coloursFor(model) === COLOURS ? "General colours are used for this model." : "Shades are close matches, not official paint codes."} Red bikes use grey buttons, so Call 112 is the only red button.</p></>}
      {section === "prices" && <><p className="muted">Sample prices, until the final price is decided.</p><Table head={["Plan", "Stickers", "First year", "Each year after"]} rows={[["Just me", 2, rupees(PRICES.plan.me), rupees(PRICES.renew.me)], ["Two riders", 4, rupees(PRICES.plan.two), rupees(PRICES.renew.two)], ["Family of 4", 8, rupees(PRICES.plan.four), rupees(PRICES.renew.four)], ["Company, 10 or more", "Any", "Quoted", "Quoted"]]} /><Table head={["Sticker", "Size", "Price"]} rows={[["Helmet", SIZES.helmet, rupees(PRICES.helmet)], ["Bike", SIZES.bike, rupees(PRICES.bike)], ["Car", SIZES.car, rupees(PRICES.car)], ["Set of 5 small", SIZES.small, rupees(PRICES.small)]]} /></>}
      {section === "languages" && <Table head={["Language", "Emergency page", "Status"]} rows={[["English", "Complete", <Chip key="c" tone="good">On</Chip>], ["Tamil", "Needs a check by a Tamil reader", <Chip key="c" tone="good">On</Chip>], ["Hindi, Malayalam, Kannada, Telugu", "Not written yet", <Chip key="c" tone="off">Later</Chip>]]} />}
      {section === "team" && <><p className="muted">These Google accounts can open admin. Others are added in the database.</p><Table head={["Google account", "Can open"]} rows={data.admins.map((a) => [a, "Everything"])} /></>}
    </main></div>
    {one && <Modal title={one.name} onClose={() => setOpen("")}><div><Plate n={one.plate} /></div><p>{one.vehicle}<br />{showMobile(one.mobile)}{one.area && <><br />{one.area}</>}<br />Plan until {showDate(one.ends)}<br />Code {one.code}</p><div className="panel act"><p>Medical details and family numbers stay hidden here.</p></div>{err && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>{err}</p>}<button className={"btn " + (one.stopped ? "quiet" : "danger")} disabled={busy} onClick={() => act(() => setStopped(one.id, !one.stopped))}>{busy ? "Saving..." : one.stopped ? "Turn sticker back on" : "Stop this sticker"}</button><button className="btn" autoFocus onClick={() => setOpen("")}>Close</button></Modal>}</>;
}
