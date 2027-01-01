import * as webpush from "web-push";
export const runtime = "nodejs"; export const dynamic = "force-dynamic"; export const maxDuration = 30;
type Job = { id: string; endpoint: string; p256dh: string; auth: string; title: string; body: string; url: string };
const rpc = async <T,>(fn: string, body: object): Promise<T> => { const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_KEY || "", "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" }); if (!r.ok) throw new Error(fn); return r.json(); };
/** Sends waiting alerts to the owner's and family's phones. It takes nothing from the caller, so calling it from outside does no harm. */
export async function POST() {
  const pub = process.env.NEXT_PUBLIC_VAPID_KEY, key = process.env.VAPID_PRIVATE_KEY; if (!pub || !key) return Response.json({ ok: false }, { status: 503 });
  try {
    webpush.setVapidDetails("https://rider2027.vercel.app", pub, key); const jobs = await rpc<Job[]>("push_take", { p_secret: key }); if (!jobs.length) return Response.json({ ok: true });
    const sent: Record<string, number> = {}; const gone: string[] = [];
    await Promise.all(jobs.map(async (j) => { try { await webpush.sendNotification({ endpoint: j.endpoint, keys: { p256dh: j.p256dh, auth: j.auth } }, JSON.stringify({ title: j.title, body: j.body, url: j.url, tag: j.id }), { TTL: 3600, urgency: "high", timeout: 10000 }); sent[j.id] = (sent[j.id] || 0) + 1; } catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) gone.push(j.endpoint); } }));
    await rpc("push_done", { p_secret: key, p_sent: sent, p_gone: gone }); return Response.json({ ok: true });
  } catch { return Response.json({ ok: false }, { status: 502 }); }
}
