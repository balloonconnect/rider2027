/**
 * The RideSafe database. These two values are public by design: they only let the website call the
 * rs_* functions in supabase/setup.sql, and never open a table. Never put a secret key in this project.
 */
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "";

export class Offline extends Error {}
/** Calls one database function. Throws Offline when there is no connection, or Error with the database's reason. */
export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  let r: Response;
  try { r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(args), cache: "no-store", signal: AbortSignal.timeout(15000) }); } catch { throw new Offline(); }
  if (r.status >= 500) throw new Offline();
  const t = await r.text(); if (!r.ok) { let m = ""; try { m = JSON.parse(t).message; } catch {} throw new Error(m || "refused"); }
  return (t ? JSON.parse(t) : null) as T;
}
/** What to tell a person when something did not work. */
export const reason = (e: unknown) => e instanceof Offline ? "No connection. Check your internet and try again." : (e as Error)?.message === "too many tries" ? "Too many tries. Wait a few minutes and try again." : "That did not work. Check the details and try again.";
