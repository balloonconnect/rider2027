"use client";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/i18n";
const KEY = "rs-lang"; const subs = new Set<() => void>(); let now: Lang | null = null;
const read = (): Lang => { if (now) return now; try { const s = localStorage.getItem(KEY); if (s === "en" || s === "ta") return (now = s); } catch { /* private mode */ } return (now = navigator.language?.startsWith("ta") ? "ta" : "en"); };
export const setLang = (l: Lang) => { now = l; try { localStorage.setItem(KEY, l); } catch { /* only for this visit */ } subs.forEach((f) => f()); };
/** One language for the whole site, kept on this phone. */
export const useLang = (): Lang => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, read, () => "en");
export const LangPick = () => { const l = useLang(); return <select aria-label="Language" className="langpick" data-en value={l} onChange={(e) => setLang(e.target.value as Lang)}><option value="en">English</option><option value="ta">தமிழ்</option></select>; };
export const SiteLang = () => <LangPick />;
type Done = { from: string; to: string }; const ATTR = ["aria-label", "placeholder", "alt", "title"]; const SKIP = "[data-en],.sticker,.st,.plate,script,style,textarea,svg";
/** Puts the customer pages in Tamil. React keeps writing English; this changes what is shown, and puts it back for English. Admin stays in English. */
export default function Translate() {
  const lang = useLang(); const path = usePathname(); const on = lang === "ta" && !path.startsWith("/admin");
  useEffect(() => { document.documentElement.lang = on ? "ta" : "en"; }, [on]);
  useEffect(() => {
    if (!on) return; let live = true; let end = () => {};
    import("@/lib/ta").then(({ tr }) => {
      if (!live) return; const texts = new Map<Text, Done>(); const attrs = new Map<Element, Record<string, Done>>();
      const text = (n: Text) => { const v = n.nodeValue || ""; if (!/[A-Za-z]/.test(v) || texts.get(n)?.to === v) return; const p = n.parentElement; if (!p || p.closest(SKIP)) return; const to = tr(v); if (to === v) return; if (p instanceof HTMLOptionElement && !p.hasAttribute("value")) p.setAttribute("value", p.text); texts.set(n, { from: v, to }); n.nodeValue = to; };
      const attr = (e: Element) => { for (const a of ATTR) { const v = e.getAttribute(a); if (!v || !/[A-Za-z]/.test(v) || attrs.get(e)?.[a]?.to === v || e.closest("[data-en],.sticker,.st,.plate")) continue; const to = tr(v); if (to !== v) { attrs.set(e, { ...attrs.get(e), [a]: { from: v, to } }); e.setAttribute(a, to); } } };
      const walk = (n: Node) => { if (n instanceof Text) return text(n); if (!(n instanceof Element)) return; attr(n); const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); while (w.nextNode()) { const c = w.currentNode; if (c instanceof Text) text(c); else attr(c as Element); } };
      const o = new MutationObserver((l) => l.forEach((m) => { if (m.type === "characterData") text(m.target as Text); else if (m.type === "attributes") attr(m.target as Element); else m.addedNodes.forEach(walk); }));
      walk(document.body); o.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
      const tidy = setInterval(() => { texts.forEach((_, n) => n.isConnected || texts.delete(n)); attrs.forEach((_, e) => e.isConnected || attrs.delete(e)); }, 30000);
      end = () => { clearInterval(tidy); o.disconnect(); texts.forEach((d, n) => { if (n.nodeValue === d.to) n.nodeValue = d.from; }); attrs.forEach((r, e) => Object.entries(r).forEach(([a, d]) => { if (e.getAttribute(a) === d.to) e.setAttribute(a, d.from); })); };
    }).catch(() => {});
    return () => { live = false; end(); };
  }, [on]);
  return null;
}
