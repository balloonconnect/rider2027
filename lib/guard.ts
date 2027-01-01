/** A random ID for this browser. It is not linked to the phone, and a new one is made every 30 days. */
export function sessionId(): string {
  const k = "rs-visit"; try { const s = JSON.parse(localStorage.getItem(k) || "null"); if (s && /^[A-Za-z0-9_-]{22}$/.test(s.id) && Date.now() - s.at < 30 * 86400000) return s.id; } catch { /* make a new one */ }
  const id = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); memory ||= id; try { localStorage.setItem(k, JSON.stringify({ id, at: Date.now() })); return id; } catch { return memory; }
}
let memory = "";
const K = Uint32Array.from({ length: 64 }, (_, i) => { let n = 1, p = 0; for (let c = -1; c < i;) { n++; let ok = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { ok = false; break; } if (ok) { c++; p = n; } } const r = Math.cbrt(p); return ((r - Math.floor(r)) * 4294967296) | 0; });
const H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
/** SHA-256 of a short text (under 56 characters), as eight numbers. */
function sha(s: string): number[] {
  const w = new Uint32Array(64); for (let i = 0; i < s.length; i++) w[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8); w[s.length >> 2] |= 0x80 << (24 - (s.length % 4) * 8); w[15] = s.length * 8;
  const R = (x: number, n: number) => (x >>> n) | (x << (32 - n)); for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + (R(a, 7) ^ R(a, 18) ^ (a >>> 3)) + w[i - 7] + (R(b, 17) ^ R(b, 19) ^ (b >>> 10)); }
  let [a, b, c, d, e, f, g, h] = H0; for (let i = 0; i < 64; i++) { const t = (h + (R(e, 6) ^ R(e, 11) ^ R(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0; const u = ((R(a, 2) ^ R(a, 13) ^ R(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; h = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0; }
  return [a, b, c, d, e, f, g, h].map((x, i) => (x + H0[i]) >>> 0);
}
export type Check = { id: string; salt: string; hash: string; max: number };
/** Solves the CAPTCHA puzzle in small pieces, so the page never freezes. */
export async function solve(c: Check): Promise<string> { const want = parseInt(c.hash.slice(0, 8), 16); for (let n = 0; n <= c.max; n++) { const h = sha(c.salt + n); if (h[0] === want && h.map((x) => x.toString(16).padStart(8, "0")).join("") === c.hash) return String(n); if (n % 1500 === 1499) await new Promise((r) => setTimeout(r)); } throw new Error("unsolved"); }

export const pushState = (): "ready" | "off" | "iphone" | "none" | "denied" => { if (typeof window === "undefined") return "none"; if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return /iPhone|iPad/.test(navigator.userAgent) ? "iphone" : "none"; return Notification.permission === "denied" ? "denied" : Notification.permission === "granted" ? "ready" : "off"; };
/** Asks permission and gives back the address that alerts are sent to. */
export async function subscribe(): Promise<PushSubscriptionJSON | null> {
  if ((await Notification.requestPermission()) !== "granted") return null; await navigator.serviceWorker.register("/sw.js"); const g = await navigator.serviceWorker.ready; const key = process.env.NEXT_PUBLIC_VAPID_KEY || ""; if (!key) throw new Error("no_key");
  const raw = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "=")), (c) => c.charCodeAt(0)); return ((await g.pushManager.getSubscription()) || (await g.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }))).toJSON();
}
