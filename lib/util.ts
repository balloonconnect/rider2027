export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const showDate = (iso: string) => {
  const [y, m, d] = (iso || "").split("-").map(Number);
  return y ? `${d} ${MONTHS[m - 1]} ${y}` : "";
};
export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => isoDate(new Date());
export const addYear = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return isoDate(new Date(y + 1, m - 1, d)); };
export const daysTo = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number); const n = new Date();
  return Math.round((new Date(y, m - 1, d).getTime() - new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime()) / 86400000);
};
export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
/** ₹0 reads as Free. */
export const money = (n: number) => (n ? rupees(n) : "Free");
export const showKm = (k: string) => (k ? Number(k).toLocaleString("en-IN") + " km" : "");

/** Indian mobile number as 10 digits, or "" if it is not valid. */
export const mobile10 = (s: string) => { const d = s.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, ""); return /^[6-9]\d{9}$/.test(d) ? d : ""; };
export const showMobile = (m: string) => (m ? `+91 ${m.slice(0, 5)} ${m.slice(5)}` : "");

/** TN38AB1234 -> TN 38 AB 1234. Returns "" if it does not look like an Indian number plate. */
export const cleanPlate = (s: string) => {
  const p = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = p.match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/); if (m) return m.slice(1).filter(Boolean).join(" ");
  const b = p.match(/^(\d{2})(BH)(\d{4})([A-Z]{1,2})$/); return b ? b.slice(1).join(" ") : "";
};

/** Random sticker code. It never contains the plate number, so nobody can guess another rider's page. */
export const newCode = () => {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const b = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(b, (x) => a[x % a.length]).join("");
};

export const wa = (mobile: string, text: string) => `https://wa.me/91${mobile}?text=${encodeURIComponent(text)}`;
/** One SMS to several people. iPhones and Android phones write this link differently. */
export const smsTo = (mobiles: string[], text: string) => { const n = mobiles.map((m) => "+91" + m).join(","), b = encodeURIComponent(text); const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); return ios && mobiles.length > 1 ? `sms:/open?addresses=${n}&body=${b}` : ios ? `sms:${n}&body=${b}` : `sms:${n}?body=${b}`; };
export const waAny = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
export const handle = (s: string) => s.trim().replace(/^https?:\/\/(www\.|m\.)?(instagram|facebook)\.com\//i, "").replace(/^(www\.)?(instagram|facebook)\.com\//i, "").replace(/^@/, "").replace(/[/?].*$/, "");
/** Only plain web links are ever turned into something a stranger can tap. */
export const safeLink = (s: string) => { if (!s.trim()) return ""; try { const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); return u.protocol === "https:" || u.protocol === "http:" ? u.href : ""; } catch { return ""; } };

/** Calendar file with a reminder 15 days before and one on the day. */
export function calendarFile(title: string, iso: string, note: string) {
  const d = iso.replace(/-/g, ""); const esc = (s: string) => s.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RideSafe//EN", "BEGIN:VEVENT", `UID:${d}-${newCode()}@ridesafe`, `DTSTAMP:${d}T000000Z`, `DTSTART;VALUE=DATE:${d}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(note)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, "TRIGGER:-P15D", "END:VALARM",
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, "TRIGGER:PT9H", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "text/calendar" })); a.download = title.replace(/[^\w ]/g, "") + ".ics"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Saves rows as a spreadsheet file. A leading = + - @ is neutralised so a cell can never run as a formula. */
export function downloadCsv(name: string, head: string[], rows: (string | number)[][]) {
  const cell = (v: string | number) => { const t = String(v ?? ""); return '"' + (/^[=+\-@\t\r]/.test(t) ? "'" : "") + t.replace(/"/g, '""') + '"'; };
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" })); a.download = name + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Blames the internet only when the request never got through. */
export const notSaved = (e: unknown) => /fetch|network|load failed/i.test(String(e)) ? "Not saved. Check your internet and try again." : "Not saved. This is a fault on our side, not your internet.";

/** Full years from a date until today. */
export const yearsSince = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); const n = new Date(); return n.getFullYear() - y - (n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d) ? 1 : 0); };
