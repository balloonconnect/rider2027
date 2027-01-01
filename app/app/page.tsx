"use client";
import { Bell, Eye, FileText, MapPin, QrCode, ShoppingBag, Users, Wrench } from "lucide-react";
import Link from "next/link";
import { Biker } from "@/components/Gate";
import { KeepLink } from "@/components/PrivateLink";
import { useStore } from "@/lib/store";
import { Avatar, Chip, Plate, Row } from "@/components/ui";
import { daysTo, showDate, showKm } from "@/lib/util";
export default function Home() {
  const { kept, sample } = useStore();
  return <Biker title="RideSafe" nav>{(r) => {
    const due = ([["Bike service", r.service.date, "/app/service"], ["Vehicle insurance", r.insuranceEnds, "/app/edit?part=papers"], ["Pollution certificate", r.pollutionEnds, "/app/edit?part=papers"], ["Health insurance", r.health?.ends || "", "/app/edit?part=medical"], ["RideSafe plan", r.planEnds, "/app/plan"]] as const).filter((x) => x[1]).map((x) => ({ n: x[0] === "Bike service" && r.kind === "car" ? "Car service" : x[0], d: x[1], h: x[2], k: daysTo(x[1]) })).sort((a, b) => a.k - b.k);
    return <><div style={{ display: "flex", gap: 16, alignItems: "center" }}><Avatar src={r.photo} name={r.name} size={64} /><div><p className="title">{r.name}</p><p className="muted">{r.brand} {r.model}</p></div></div>
      {!kept && !sample && <div className="panel amber stack"><p><b>Save your private link.</b> It is the only way to open your details on another phone.</p><KeepLink /></div>}
      <section className="dark stack"><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}><Plate n={r.plate} /><Chip tone={r.stopped ? "sos" : "good"}>{r.stopped ? "Stopped" : "Working"}</Chip></div><p style={{ color: "var(--on-dark-muted)" }}>Code {r.code}</p><Link className="btn" style={{ background: "var(--amber)", color: "#12183A" }} href={"/s/" + r.code}><Eye size={20} aria-hidden /> See what strangers see</Link></section>
      <section className="stack"><h2>Coming up</h2><div className="card">{due.length ? due.slice(0, 4).map((x) => <Row key={x.n} icon={x.n.includes("service") ? Wrench : Bell} title={x.n} note={showDate(x.d) + (x.n.includes("service") && r.service.km ? ` or ${showKm(r.service.km)}` : "")} href={x.h} end={<Chip tone={x.k < 0 ? "sos" : x.k <= 15 ? "amber" : "off"}>{x.k < 0 ? "Overdue" : x.k === 0 ? "Today" : `${x.k} day${x.k === 1 ? "" : "s"}`}</Chip>} />) : <Row icon={Bell} title="Add your dates" note="Service, insurance and pollution" href="/app/edit?part=papers" />}</div></section>
      <section className="stack"><h2>Your tools</h2><div className="card"><Row icon={Wrench} title={r.kind === "car" ? "Car service" : "Bike service"} note="Next service km and date" href="/app/service" /><Row icon={MapPin} title="Ride message" note="Tell family when you will be back" href="/app/ride" /><Row icon={FileText} title="Documents" note="Kept in your own Google Drive" href="/app/documents" /><Row icon={QrCode} title="My sticker" note="Design, test QR and lost sticker" href="/app/sticker" /><Row icon={Users} title="Emergency contacts" note={r.contacts.map((c) => c.name).join(", ")} href="/app/edit?part=contacts" /><Row icon={ShoppingBag} title="Order stickers" note="Helmet, bike, car and small" href="/app/shop" /></div></section></>;
  }}</Biker>;
}
