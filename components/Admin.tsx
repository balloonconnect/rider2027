"use client";
import { Bike, CalendarClock, Languages, LayoutDashboard, LogOut, Menu, Package, Phone as PhoneIcon, Printer, QrCode, RefreshCw, Settings as Cog, ShieldCheck, UserCog, Users, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { auth, loadAdmin, saveOrder, setStopped, googleButton, type AdminData, type AdminOrder, type AdminRider } from "@/lib/admin";
import { BIKES, CARS, COLOURS, coloursFor } from "@/lib/data";
import { daysTo, rupees, showDate, showMobile } from "@/lib/util";
import PrintSheet from "./PrintSheet";
import ShopSettings from "./ShopSettings";
import { Chip, Field, Modal, Phone, Plate, Row, Top } from "./ui";

const NAV: [string, string, LucideIcon][] = [["overview", "Overview", LayoutDashboard], ["riders", "Riders", Users], ["renewals", "Renewals", CalendarClock], ["scans", "Scans", QrCode], ["orders", "Orders", Package], ["vehicles", "Vehicles and colours", Bike], ["settings", "Shop settings", Cog], ["languages", "Languages", Languages], ["team", "Team", UserCog]];
/** The four pages used every day. The rest sit under More. */
const TABS = ["overview", "riders", "orders", "scans"];
const link = (k: string) => (k === "overview" ? "/admin" : "/admin/" + k);
const STATUS = ["To pay", "Paid", "Printing", "Posted", "Done", "Cancelled"] as const;
const state = (r: AdminRider): [string, "good" | "sos" | "amber"] => (r.stolen ? ["Stolen", "sos"] : r.stopped ? ["Stopped", "sos"] : !r.ends ? ["No plan", "amber"] : daysTo(r.ends) < 0 ? ["Plan ended", "amber"] : ["Working", "good"]);
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
/** A table on a computer. On a phone it becomes cards: your own when given, or label and value pairs. */
const Table = ({ head, rows, cards, empty = "Nothing here yet." }: { head: string[]; rows: React.ReactNode[][]; cards?: React.ReactNode[]; empty?: string }) => <>
  <div className={"tablewrap" + (cards ? " wide-only" : " stackable")}><table><thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{rows.length ? rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k} data-label={head[k]}>{c}</td>)}</tr>) : <tr><td colSpan={head.length}>{empty}</td></tr>}</tbody></table></div>
  {cards && <div className="card phone-only">{cards.length ? cards : <p className="muted" style={{ padding: 16 }}>{empty}</p>}</div>}</>;

/** Keeps the last answer while moving between pages, so nothing flashes. Forgotten on sign-out or reload. */
let last: { data: AdminData; email: string } | null = null;
type Step = "opening" | "out" | "denied" | "failed" | "in";
/** The page only decides what to show. The database checks the Google account again on every request. */
export default function Admin({ section }: { section: string }) {
  const [step, setStep] = useState<Step>(last ? "in" : "opening"); const [email, setEmail] = useState(last?.email || ""); const [data, setData] = useState<AdminData | null>(last?.data || null); const [msg, setMsg] = useState(""); const [tries, setTries] = useState(0); const btn = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    try {
      const { data: s } = await auth().auth.getSession(); if (!s.session) { last = null; setData(null); return setStep("out"); }
      const who = s.session.user.email || ""; setEmail(who); const d = await loadAdmin(); last = { data: d, email: who }; setData(d); setStep("in");
    } catch (e) { if (last && !/not_admin|permission denied/.test(String(e))) throw e; last = null; setData(null); setStep(/not_admin|permission denied/.test(String(e)) ? "denied" : "failed"); }
  }, []);
  useEffect(() => {
    load().catch(() => {}); const { data: l } = auth().auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") { last = null; setData(null); setStep("out"); } }); return () => l.subscription.unsubscribe();
  }, [load]);
  useEffect(() => {
    if (step !== "out" || !btn.current) return;
    googleButton(btn.current, () => { setMsg(""); setStep("opening"); load(); }, () => { setMsg("Google sign-in did not finish. Try again."); setTries((n) => n + 1); }).catch(() => setMsg("Google's button did not load. Check your internet, then reload this page."));
  }, [step, load, tries]);
  const out = async () => { await auth().auth.signOut({ scope: "local" }); last = null; setData(null); setStep("out"); };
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
  const [q, setQ] = useState(""); const [open, setOpen] = useState(""); const [more, setMore] = useState(false); const [oid, setOid] = useState(""); const [track, setTrack] = useState(""); const [print, setPrint] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [brand, setBrand] = useState("Royal Enfield"); const [model, setModel] = useState("Super Meteor 650");
  const { riders, orders, scans } = data; const one = riders.find((r) => r.id === open); const ord = orders.find((o) => o.id === oid); const title = NAV.find((x) => x[0] === section)![1]; const has = (...a: string[]) => a.join(" ").toLowerCase().includes(q.trim().toLowerCase());
  const act = async (f: () => Promise<unknown>) => { setBusy(true); setErr(""); try { await f(); await reload(); } catch { setErr("That change was not saved. Check your internet and try again."); } setBusy(false); };
  const found = riders.filter((r) => has(r.name, r.plate, r.plate.replace(/ /g, ""), r.code, r.mobile, r.area, r.vehicle));
  const left = (r: AdminRider) => { const k = daysTo(r.ends); return <Chip tone={k < 0 ? "sos" : "amber"}>{k < 0 ? "Ended" : k === 0 ? "Today" : k + (k === 1 ? " day" : " days")}</Chip>; };
  const soon = riders.filter((r) => r.ends && daysTo(r.ends) <= 30).sort((a, b) => a.ends.localeCompare(b.ends)); const todo = orders.filter((o) => ["Paid", "Printing"].includes(o.status)); const check = orders.filter((o) => o.status === "To pay" && o.payRef); const jobs = todo.length + check.length; const week = scans.filter((s) => Date.now() - new Date(s.at).getTime() < 7 * 86400000).length;
  const all: Record<string, string[]> = { ...BIKES, ...Object.fromEntries(Object.entries(CARS).map(([k, v]) => [k in BIKES ? k + " cars" : k, v])) };
  const status = (o: AdminOrder) => <select disabled={busy} aria-label={"Status of " + o.id} className="search status" value={o.status} onChange={(e) => act(() => saveOrder(o.id, e.target.value))}>{STATUS.map((s) => <option key={s}>{s}</option>)}</select>;
  const openOrder = (o: AdminOrder) => { setOid(o.id); setTrack(o.tracking); };
  const ref = (o: AdminOrder) => o.payRef ? <>UPI {o.payRef}</> : o.status === "To pay" ? "Not paid yet" : "";
  const orderTable = (list: AdminOrder[], empty = "No orders yet.") => <Table head={["Order", "Rider", "Items", "Payment", "Date", "Total", "Status", ""]} empty={empty} rows={list.map((o) => [o.id, <>{o.name}<br /><span className="muted">{o.plate}</span></>, o.items, ref(o), showDate(o.at), rupees(o.total), status(o), <button key="b" className="btn mini plain" aria-label={"Open order " + o.id} onClick={() => openOrder(o)}>Open</button>])}
    cards={list.map((o) => <div className="line stack" key={o.id} style={{ padding: 16 }}><div className="split"><span className="strong">{o.name}</span><span className="strong">{rupees(o.total)}</span></div><p>{o.items}</p><p className="small muted">{ref(o) && <>{ref(o)}<br /></>}{o.plate}, {showDate(o.at)}, {o.id}</p>{status(o)}<button className="btn mini quiet" style={{ width: "100%", minHeight: 48 }} aria-label={"Open order " + o.id} onClick={() => openOrder(o)}>Address, print and courier</button></div>)} />;
  const toPrint = orders.find((o) => o.id === print); if (toPrint) return <PrintSheet o={toPrint} close={() => setPrint("")} />;
  return <><div className="admin">
    <nav className="side" aria-label="Admin"><p className="title grow" style={{ flex: "none", color: "#fff", display: "flex", gap: 10, padding: "4px 12px 20px" }}><ShieldCheck color="#FFB020" aria-hidden /> RideSafe</p>{NAV.map(([k, l, I]) => <Link key={k} href={link(k)} aria-current={section === k ? "page" : undefined}><I size={20} aria-hidden />{l}</Link>)}
      <span className="grow" style={{ flex: 1 }} /><span className="who small" style={{ padding: "8px 14px", overflowWrap: "anywhere" }}>{email}</span><button onClick={out} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, padding: "0 14px", color: "#fff", whiteSpace: "nowrap" }}><LogOut size={20} aria-hidden /> Sign out</button></nav>
    <main className="main"><div className="bar"><h1>{title}</h1>{["riders", "orders"].includes(section) && <input className="search" type="search" aria-label="Search" placeholder="Search name, plate or code" value={q} onChange={(e) => setQ(e.target.value)} />}<button className="btn mini plain refresh" disabled={busy} aria-label="Refresh" onClick={() => act(async () => {})}><RefreshCw size={18} aria-hidden /><span>Refresh</span></button></div>
      {err && <p className="panel sos" role="alert">{err}</p>}
      {section === "overview" && <><div className="tiles">{([["Riders", data.rider_count, "riders"], ["Payments to check", check.length, "orders"], ["Orders to pack", todo.length, "orders"], ["Scans in the last 7 days", week, "scans"]] as const).map(([a, b, c]) => <Link key={a} href={"/admin/" + c}><span className="title">{b}</span><span className="small muted">{a}</span></Link>)}</div>{!data.settings.open && <div className="panel amber" style={{ flexDirection: "column" }}><p><b>Orders are closed.</b><br />Add your UPI ID, WhatsApp number and prices, then open orders.</p><Link className="btn mini" href="/admin/settings">Shop settings</Link></div>}{check.length > 0 && <section className="stack"><h2>Payments to check</h2><p className="muted">Match the UPI reference in your bank or UPI app, then mark the order Paid.</p>{orderTable(check)}</section>}<section className="stack"><h2>Orders to pack</h2>{orderTable(todo, "Nothing to pack.")}</section></>}
      {section === "riders" && <><Table head={["Rider", "Number plate", "Vehicle", "Joined", "Plan until", "Scans", "Sticker", ""]} empty={q ? "No rider matches that search." : "No riders yet. They show here after sign-up."} rows={found.map((r) => [r.name, r.plate, r.vehicle, showDate(r.joined), showDate(r.ends) || "No plan", r.scans, <Chip key="c" tone={state(r)[1]}>{state(r)[0]}</Chip>, <button key="b" className="btn mini plain" aria-label={"Open " + r.name} onClick={() => setOpen(r.id)}>Open</button>])}
        cards={found.map((r) => <Row key={r.id} title={r.name} note={r.plate + (r.vehicle ? ", " + r.vehicle : "")} onClick={() => setOpen(r.id)} end={<Chip tone={state(r)[1]}>{state(r)[0]}</Chip>} />)} />{data.rider_count > riders.length && <p className="small muted">Showing the newest {riders.length} of {data.rider_count} riders.</p>}</>}
      {section === "renewals" && <><p className="muted">Plans ending in the next 30 days, or already ended. Call 112, family and medical details keep working after a plan ends.</p><Table head={["Rider", "Mobile", "Ends", "Time left"]} empty="No plans are ending soon." rows={soon.map((r) => [r.name, showMobile(r.mobile), showDate(r.ends), left(r)])}
        cards={soon.map((r) => <Row key={r.id} icon={PhoneIcon} title={r.name} note={`Ends ${showDate(r.ends)}. Tap to call.`} href={"tel:+91" + r.mobile} end={left(r)} />)} /></>}
      {section === "scans" && <><p className="muted">Each time a sticker page is opened, counted once a minute. We do not record who scanned or where.</p><Table head={["When", "Rider", "Number plate", "Code"]} empty="No scans yet." rows={scans.map((s) => [when(s.at), s.name, s.plate, s.code])} cards={scans.map((s, i) => <Row key={i} title={s.name} note={s.plate} end={<span className="small muted">{when(s.at)}</span>} />)} /></>}
      {section === "orders" && orderTable(orders.filter((o) => has(o.name, o.plate, o.id, o.address)), q ? "No order matches that search." : "No orders yet.")}
      {section === "vehicles" && <><div className="bar" style={{ justifyContent: "flex-start" }}><label className="field" style={{ flex: "0 1 260px" }}><span>Brand</span><select value={brand} onChange={(e) => { setBrand(e.target.value); setModel(all[e.target.value][0]); }}>{Object.keys(all).map((b) => <option key={b}>{b}</option>)}</select></label><label className="field" style={{ flex: "0 1 260px" }}><span>Model</span><select value={model} onChange={(e) => setModel(e.target.value)}>{all[brand].map((m) => <option key={m}>{m}</option>)}</select></label></div><Table head={["Colour", "Shade", "App colours"]} rows={coloursFor(model).map((c) => [c.name, <span key="s" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}><i style={{ width: 28, height: 28, borderRadius: "50%", background: c.hex, boxShadow: "0 0 0 1px var(--muted)" }} />{c.hex}</span>, <span key="t" data-bike={c.theme} className="btn mini" style={{ width: "auto", display: "inline-flex" }}>{c.theme === "Silver" ? "Grey" : c.theme}</span>])} /><p className="small muted">{coloursFor(model) === COLOURS ? "General colours are used for this model." : "Shades are close matches, not official paint codes."} Red bikes use grey buttons, so Call 112 is the only red button.</p></>}
      {section === "settings" && <ShopSettings shop={data.settings} reload={reload} />}
      {section === "languages" && <Table head={["Language", "Emergency page", "Status"]} rows={[["English", "Complete", <Chip key="c" tone="good">On</Chip>], ["Tamil", "Needs a check by a Tamil reader", <Chip key="c" tone="good">On</Chip>], ["Hindi, Malayalam, Kannada, Telugu", "Not written yet", <Chip key="c" tone="off">Later</Chip>]]} />}
      {section === "team" && <><p className="muted">These Google accounts can open admin. Others are added in the database.</p><Table head={["Google account", "Can open"]} rows={data.admins.map((a) => [a, "Everything"])} /></>}
    </main></div>
    <nav className="nav tabs" aria-label="Admin pages">{NAV.filter((x) => TABS.includes(x[0])).sort((a, b) => TABS.indexOf(a[0]) - TABS.indexOf(b[0])).map(([k, l, I]) => <Link key={k} href={link(k)} aria-current={section === k ? "page" : undefined}><span><I size={22} aria-hidden />{k === "orders" && jobs > 0 && <b aria-label={jobs + " to do"}>{jobs}</b>}</span>{l}</Link>)}
      <button onClick={() => setMore(true)} aria-haspopup="dialog" aria-expanded={more} aria-current={TABS.includes(section) ? undefined : "page"}><span><Menu size={22} aria-hidden /></span>More</button></nav>
    {more && <div className="back sheetback" onClick={() => setMore(false)} onKeyDown={(e) => e.key === "Escape" && setMore(false)}><div className="sheet" role="dialog" aria-modal="true" aria-label="More pages" onClick={(e) => e.stopPropagation()}><div className="split"><h2>More</h2><button className="iconbtn" autoFocus aria-label="Close" onClick={() => setMore(false)}><X aria-hidden /></button></div>
      <div className="card inset">{NAV.filter((x) => !TABS.includes(x[0])).map(([k, l, I]) => <Link key={k} className="row" href={link(k)} aria-current={section === k ? "page" : undefined} onClick={() => setMore(false)}><I size={22} color="var(--act)" aria-hidden /><span className="t strong">{l}</span>{k === "renewals" && soon.length > 0 && <Chip tone="amber">{soon.length}</Chip>}</Link>)}</div>
      <p className="small muted" style={{ overflowWrap: "anywhere" }}>Signed in as {email}</p><button className="btn quiet" onClick={out}><LogOut size={20} aria-hidden /> Sign out</button></div></div>}
    {ord && <Modal title={"Order " + ord.id} onClose={() => setOid("")}><p><b>{ord.name}</b>, {ord.plate}<br />{ord.items}<br />{rupees(ord.total)}{ref(ord) && <>, {ref(ord)}</>}</p>{ord.kind !== "renew" && <p style={{ whiteSpace: "pre-line" }}><b>Send to</b><br />{ord.name}<br />{ord.address}<br />{showMobile(ord.mobile)}</p>}
      <a className="btn quiet" href={"tel:+91" + ord.mobile}><PhoneIcon size={20} aria-hidden /> Call {ord.name.split(" ")[0]}</a>
      {ord.status === "To pay" && <button className="btn" disabled={busy} onClick={() => act(() => saveOrder(ord.id, "Paid"))}>{busy ? "Saving..." : "Payment received, mark Paid"}</button>}
      {ord.kind !== "renew" && ["Paid", "Printing", "Posted"].includes(ord.status) && <><button className="btn" onClick={() => { setPrint(ord.id); setOid(""); }}><Printer size={20} aria-hidden /> Print stickers</button><Field label="Courier name and tracking number" value={track} onChange={setTrack} max={200} /><button className="btn quiet" disabled={busy || !track.trim()} onClick={() => act(() => saveOrder(ord.id, "Posted", track))}>{busy ? "Saving..." : ord.status === "Posted" ? "Save courier details" : "Save and mark Posted"}</button></>}
      {err && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>{err}</p>}<button className="btn quiet" autoFocus onClick={() => setOid("")}>Close</button></Modal>}
    {one && <Modal title={one.name} onClose={() => setOpen("")}><div><Plate n={one.plate} /></div><p>{one.vehicle}{one.area && <><br />{one.area}</>}<br />{one.ends ? "Plan until " + showDate(one.ends) : "No plan yet"}<br />Code {one.code}</p><a className="btn quiet" href={"tel:+91" + one.mobile}><PhoneIcon size={20} aria-hidden /> Call {showMobile(one.mobile)}</a><div className="panel act"><p>Medical details and family numbers stay hidden here.</p></div>{err && <p role="alert" className="small" style={{ color: "var(--sos-text)" }}>{err}</p>}<button className={"btn " + (one.stopped ? "quiet" : "danger")} disabled={busy} onClick={() => act(() => setStopped(one.id, !one.stopped))}>{busy ? "Saving..." : one.stopped ? "Turn sticker back on" : "Stop this sticker"}</button><button className="btn" autoFocus onClick={() => setOpen("")}>Close</button></Modal>}</>;
}
