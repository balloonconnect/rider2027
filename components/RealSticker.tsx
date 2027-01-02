"use client";
/* eslint-disable @next/next/no-img-element */
import { useSyncExternalStore, type CSSProperties } from "react";
import { commonQR, INSTAGRAM } from "@/lib/data";
import { QR } from "./ui";
/** The one RideSafe sticker design. Every number is in millimetres and matches the Photoshop files.
 *  qr: left, top, size. en and ta: size, line height and top of the two lines. logo: width, top. */
type Lines = [[number, number, number], [number, number, number]];
type Size = { w: number; h: number; edge: number; qr: [number, number, number]; x: number; tw: number; mid?: boolean; en: Lines; ta: Lines; logo: [number, number]; web: number; insta: number; text: number; icon: number };
const SIZES: Record<string, Size> = {
  helmet: { w: 62, h: 30, edge: 1, qr: [3, 3, 24], x: 29.5, tw: 29.5, en: [[4.3, 4.6, 3], [5.6, 5.8, 7.3]], ta: [[2.95, 4.6, 3], [3.67, 5.6, 7.6]], logo: [23, 14.1], web: 20.7, insta: 24.2, text: 2.35, icon: 3 },
  car: { w: 86, h: 42, edge: 1.3, qr: [4, 4, 34], x: 41.5, tw: 40.3, en: [[6.4, 7, 4], [9, 9.5, 10.6]], ta: [[4.03, 6.4, 4.2], [5, 7.4, 11.2]], logo: [30, 20.9], web: 29.7, insta: 34.2, text: 3.1, icon: 3.9 },
  bike: { w: 42, h: 60, edge: 1.2, qr: [7.5, 3.6, 27], x: 3, tw: 36, mid: true, en: [[4.3, 4.6, 31.6], [5.8, 6, 35.9]], ta: [[3.6, 4.6, 31.7], [4, 5.6, 36.2]], logo: [24, 42.7], web: 50, insta: 53.6, text: 2.5, icon: 3.1 },
};
const SMALL = { w: 25, h: 25, edge: 0.8, qr: [3.6, 1.9, 17.8] as [number, number, number] };
export const WORDS = { en: ["Need help?", "Scan me"], ta: ["உதவி வேண்டுமா?", "ஸ்கேன் செய்க"] } as const;
/** Owners who chose Tamil words get the Tamil sticker. */
export const isTamil = (s?: string) => /[\u0B80-\u0BFF]/.test(s || "");
const u = (n: number) => `calc(var(--u) * ${n})`;
const at = (x: number, y: number, w: number, h?: number): CSSProperties => ({ left: u(x), top: u(y), width: u(w), ...(h ? { height: u(h) } : {}) });
// Icons: Font Awesome Free, CC BY 4.0
const GLOBE = "M351.9 280l-190.9 0c2.9 64.5 17.2 123.9 37.5 167.4 11.4 24.5 23.7 41.8 35.1 52.4 11.2 10.5 18.9 12.2 22.9 12.2s11.7-1.7 22.9-12.2c11.4-10.6 23.7-28 35.1-52.4 20.3-43.5 34.6-102.9 37.5-167.4zM160.9 232l190.9 0C349 167.5 334.7 108.1 314.4 64.6 303 40.2 290.7 22.8 279.3 12.2 268.1 1.7 260.4 0 256.4 0s-11.7 1.7-22.9 12.2c-11.4 10.6-23.7 28-35.1 52.4-20.3 43.5-34.6 102.9-37.5 167.4zm-48 0C116.4 146.4 138.5 66.9 170.8 14.7 78.7 47.3 10.9 131.2 1.5 232l111.4 0zM1.5 280c9.4 100.8 77.2 184.7 169.3 217.3-32.3-52.2-54.4-131.7-57.9-217.3L1.5 280zm398.4 0c-3.5 85.6-25.6 165.1-57.9 217.3 92.1-32.7 159.9-116.5 169.3-217.3l-111.4 0zm111.4-48C501.9 131.2 434.1 47.3 342 14.7 374.3 66.9 396.4 146.4 399.9 232l111.4 0z";
const INSTA = "M224.3 141a115 115 0 1 0 -.6 230 115 115 0 1 0 .6-230zm-.6 40.4a74.6 74.6 0 1 1 .6 149.2 74.6 74.6 0 1 1 -.6-149.2zm93.4-45.1a26.8 26.8 0 1 1 53.6 0 26.8 26.8 0 1 1 -53.6 0zm129.7 27.2c-1.7-35.9-9.9-67.7-36.2-93.9-26.2-26.2-58-34.4-93.9-36.2-37-2.1-147.9-2.1-184.9 0-35.8 1.7-67.6 9.9-93.9 36.1s-34.4 58-36.2 93.9c-2.1 37-2.1 147.9 0 184.9 1.7 35.9 9.9 67.7 36.2 93.9s58 34.4 93.9 36.2c37 2.1 147.9 2.1 184.9 0 35.9-1.7 67.7-9.9 93.9-36.2 26.2-26.2 34.4-58 36.2-93.9 2.1-37 2.1-147.8 0-184.8zM399 388c-7.8 19.6-22.9 34.7-42.6 42.6-29.5 11.7-99.5 9-132.1 9s-102.7 2.6-132.1-9c-19.6-7.8-34.7-22.9-42.6-42.6-11.7-29.5-9-99.5-9-132.1s-2.6-102.7 9-132.1c7.8-19.6 22.9-34.7 42.6-42.6 29.5-11.7 99.5-9 132.1-9s102.7-2.6 132.1 9c19.6 7.8 34.7 22.9 42.6 42.6 11.7 29.5 9 99.5 9 132.1s2.7 102.7-9 132.1z";
/** Real size on paper: one unit is 1 mm. */
export function RealSticker({ kind, link, tamil }: { kind: string; link: string; tamil?: boolean }) {
  const s = SIZES[kind]; const b = s || SMALL; const url = commonQR(link);
  const box = <><i className="st-edge" style={{ inset: u(b.edge) }} /><div className="st-qr" style={at(b.qr[0], b.qr[1], b.qr[2], b.qr[2])}><QR value={url} ink="#0E4B3F" paper="none" /></div></>;
  if (!s) return <div className="st st-small" style={{ width: u(b.w), height: u(b.h) }}>{box}<img src="/logo-green-small.svg" alt="RideSafe" style={at(5.5, 20.25, 14)} /></div>;
  const words = WORDS[tamil ? "ta" : "en"], lines = tamil ? s.ta : s.en; const fit = Math.min(s.text, (s.tw - s.icon * 1.42) / (link.length * 0.56));
  const row = (y: number, d: string, vb: string, t: string, size: number) => <div className="st-row" style={{ ...at(s.x, y, s.tw, s.icon), gap: u(s.icon * 0.42), fontSize: u(size), justifyContent: s.mid ? "center" : undefined }}><svg viewBox={vb} style={{ width: u(s.icon), height: u(s.icon) }} aria-hidden><path d={d} /></svg><span>{t}</span></div>;
  return <div className={"st st-" + kind} lang={tamil ? "ta" : "en"} style={{ width: u(s.w), height: u(s.h), textAlign: s.mid ? "center" : undefined }}>{box}
    {words.map((w, i) => <b key={w} style={{ ...at(s.x, lines[i][2], s.tw), fontSize: u(lines[i][0]), lineHeight: u(lines[i][1]) }}>{w}</b>)}
    <img src="/logo-green.svg" alt="RideSafe by AI Pattarai" style={at(s.mid ? (s.w - s.logo[0]) / 2 : s.x, s.logo[1], s.logo[0])} />
    {row(s.web, GLOBE, "0 0 512 512", link, fit)}{row(s.insta, INSTA, "0 32 448 448", "@" + INSTAGRAM, s.text)}</div>;
}
const none = () => () => {};
/** The same sticker, drawn as wide as the space it has on a screen. */
export function Sticker({ kind, tamil }: { kind: string; tamil?: boolean }) {
  const host = useSyncExternalStore(none, () => location.host, () => ""); const w = (SIZES[kind] || SMALL).w;
  return <div className="stfit" style={{ "--w": w } as CSSProperties}><div>{host && <RealSticker kind={kind} link={host} tamil={tamil} />}</div></div>;
}
