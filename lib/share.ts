import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import type { PublicRider, Theme } from "./data";

/**
 * There is no database yet, so another phone cannot look up a code.
 * For testing, the QR carries the rider's public details inside the link itself, after the # sign.
 * That part of a link is never sent to a server. Photos are left out because they are too big.
 */
export function shareLink(origin: string, p: PublicRider) {
  const h = p.health; const flags = [p.showMobile, p.canMessage, p.ended, p.stolen, p.stopped].map((x) => (x ? 1 : 0)).join("");
  // Plain list in a fixed order keeps the QR small enough to scan easily.
  const small = [p.code, p.name, p.plate, p.vehicle, p.theme, p.blood, p.allergies, p.medicines, p.conditions, p.mobile, p.email, p.instagram, p.facebook, p.link, p.area, p.insuranceEnds, flags,
    h ? [h.company, h.policy, h.holder === p.name ? "" : h.holder, h.ends, h.cover, h.helpline].join("~") : "", ...p.contacts.map((c) => [c.name, c.relation, c.mobile].join("~"))].map((x) => String(x).replace(/\|/g, "/")).join("|");
  return `${origin}/s/${p.code}#${compressToEncodedURIComponent(small)}`;
}

const text = (v: unknown, n = 80) => (typeof v === "string" ? v.slice(0, n) : "");
const digits = (v: unknown) => text(v, 20).replace(/\D/g, "").slice(0, 10);
const THEMES = ["RideSafe", "Green", "Blue", "Red", "Black", "Silver", "Orange", "Yellow"];

/** A link can be edited by anyone, so every field is checked and cut to size. */
export function readShare(hash: string): PublicRider | null {
  try {
    const o = (decompressFromEncodedURIComponent(hash.replace(/^#/, "")) || "").split("|"); if (o.length < 18 || !o[1]) return null;
    const h = o[17] ? o[17].split("~") : null; const f = (i: number) => o[16][i] === "1"; const name = text(o[1], 60);
    return {
      code: text(o[0], 6), name, first: name.split(" ")[0], plate: text(o[2], 14), vehicle: text(o[3]), theme: (THEMES.includes(o[4]) ? o[4] : "RideSafe") as Theme,
      blood: text(o[5], 3), allergies: text(o[6], 120), medicines: text(o[7], 120), conditions: text(o[8], 120), mobile: digits(o[9]), email: text(o[10]), instagram: text(o[11], 40), facebook: text(o[12], 60),
      link: text(o[13], 120), area: text(o[14], 60), insuranceEnds: text(o[15], 10), showMobile: f(0), canMessage: f(1), ended: f(2), stolen: f(3), stopped: f(4),
      health: h && { company: text(h[0]), policy: text(h[1], 40), holder: text(h[2], 60) || name, ends: text(h[3], 10), cover: text(h[4], 20), helpline: text(h[5], 20) },
      contacts: o.slice(18, 23).map((c) => c.split("~")).map((c) => ({ name: text(c[0], 40), relation: text(c[1], 30), mobile: digits(c[2]) })).filter((c) => c.mobile.length === 10),
    };
  } catch { return null; }
}
