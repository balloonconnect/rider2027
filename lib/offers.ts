export type Offer = { title: string; kind: "percent" | "rupees"; value: number; applies: string[]; ends: string | null };
/** The same sum as in the database, which always has the last word. */
export const cut = (o: Offer, t: number) => Math.max(0, Math.min(t - 1, o.kind === "percent" ? Math.floor((t * o.value) / 100) : o.value));
export const best = (list: Offer[] | undefined, kind: string, t: number): Offer | null => (list || []).filter((o) => o.applies.includes(kind) && cut(o, t) > 0).sort((a, b) => cut(b, t) - cut(a, t))[0] || null;
/** Access is promised within 12 hours of the payment reference. */
export const accessBy = (iso: string) => new Date(new Date(iso).getTime() + 12 * 3600000);
export const clock = (d: Date) => d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export type PlanSize = { months: number; helmet: number; bike: number; car: number; small: number };
export const lasts = (m: number) => m === 12 ? "1 year" : m % 12 === 0 ? `${m / 12} years` : m === 1 ? "1 month" : `${m} months`;
/** A bike owner gets helmet and bike stickers, a car owner gets car stickers. */
export const stickersIn = (p: PlanSize, kind: string) => ([["helmet", "Helmet sticker"], ["bike", "Bike sticker"], ["car", "Car sticker"], ["small", "Set of 5 small"]] as const).filter(([k]) => p[k] > 0 && (k === "small" || (kind === "car") === (k === "car"))).map(([k, l]) => `${p[k]} × ${l}`).join(", ");
