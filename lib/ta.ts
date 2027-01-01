import { WORDS } from "./ta-words";
/** One line for each sentence: English = Tamil. {1}, {2} are names, numbers or dates. */
const exact = new Map<string, string>(); const shapes: [RegExp, string][] = [];
for (const l of WORDS.split("\n")) { const i = l.indexOf(" = "); if (i < 1) continue; const en = l.slice(0, i).trim(), ta = l.slice(i + 3).trim(); if (/\{\d\}/.test(en)) shapes.push([new RegExp("^" + en.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\d\}/g, "(.*?)") + "$"), ta]); else exact.set(en, ta); }
// The most exact sentence wins.
shapes.sort((a, b) => b[0].source.replace(/\(\.\*\?\)/g, "").length - a[0].source.replace(/\(\.\*\?\)/g, "").length);
const M: Record<string, string> = { Jan: "ஜனவரி", Feb: "பிப்ரவரி", Mar: "மார்ச்", Apr: "ஏப்ரல்", May: "மே", Jun: "ஜூன்", Jul: "ஜூலை", Aug: "ஆகஸ்ட்", Sep: "செப்டம்பர்", Sept: "செப்டம்பர்", Oct: "அக்டோபர்", Nov: "நவம்பர்", Dec: "டிசம்பர்" };
const date = (s: string) => s.replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)\b/g, (_, d, m) => `${d} ${M[m] || M[m.slice(0, 3)]}`).replace(/\b(\d{1,2}:\d{2}(?::\d{2})?) ?([ap]m)\b/gi, (_, t, p) => `${/a/i.test(p) ? "மு.ப." : "பி.ப."} ${t}`);
function look(s: string, deep = 0): string {
  const hit = exact.get(s); if (hit) return hit; if (!/[A-Za-z]/.test(s)) return s;
  const d = date(s); if (d !== s && !/[A-Za-z]{2}/.test(d.replace(/IST|UTC/g, ""))) return d;
  for (const [r, t] of shapes) { const m = s.match(r); if (m) return t.replace(/\{(\d)\}/g, (_, n) => look(m[+n] || "", deep + 1)); }
  if (deep < 3 && s.includes(", ")) { const p = s.split(", "); const q = p.map((x) => look(x, deep + 1)); if (q.some((x, i) => x !== p[i])) return q.join(", "); }
  return d;
}
/** Tamil for one piece of text. Names, number plates and anything a person typed stay as they are. */
export const tr = (v: string) => { const s = v.replace(/\s+/g, " ").trim(); const t = look(s); return t === s ? v : (/^\s/.test(v) ? " " : "") + t + (/\s$/.test(v) ? " " : ""); };
