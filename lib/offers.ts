export type Offer = { title: string; kind: "percent" | "rupees"; value: number; applies: string[]; ends: string | null };
/** The same sum as in the database, which always has the last word. */
export const cut = (o: Offer, t: number) => Math.max(0, Math.min(t - 1, o.kind === "percent" ? Math.floor((t * o.value) / 100) : o.value));
export const best = (list: Offer[] | undefined, kind: string, t: number): Offer | null => (list || []).filter((o) => o.applies.includes(kind) && cut(o, t) > 0).sort((a, b) => cut(b, t) - cut(a, t))[0] || null;
/** Access is promised within 12 hours of the payment reference. */
export const accessBy = (iso: string) => new Date(new Date(iso).getTime() + 12 * 3600000);
export const clock = (d: Date) => d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
