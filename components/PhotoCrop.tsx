"use client";
import { RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "./ui";
const VIEW = 280, OUT = 480;
type Pos = { zoom: number; x: number; y: number; turn: number };
const START: Pos = { zoom: 1, x: 0, y: 0, turn: 0 };
/** Move, zoom and turn a photo inside a circle. x and y are in view pixels from the centre. */
export default function PhotoCrop({ file, onDone, onCancel }: { file: Blob; onDone: (jpeg: string) => void; onCancel: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null); const img = useRef<ImageBitmap | null>(null); const fingers = useRef(new Map<number, { x: number; y: number }>()); const gap = useRef(0);
  const [p, setP] = useState<Pos>(START); const [state, setState] = useState<"opening" | "ready" | "bad">("opening");
  /** Keeps the photo covering the whole circle. */
  const fit = useCallback((n: Pos): Pos => { const i = img.current; if (!i) return n; const zoom = Math.min(5, Math.max(1, n.zoom)); const s = (VIEW / Math.min(i.width, i.height)) * zoom; const side = n.turn % 2 === 1; const w = (side ? i.height : i.width) * s, h = (side ? i.width : i.height) * s; const mx = (w - VIEW) / 2, my = (h - VIEW) / 2; return { zoom, turn: n.turn, x: Math.min(mx, Math.max(-mx, n.x)), y: Math.min(my, Math.max(-my, n.y)) }; }, []);
  const draw = useCallback((c: HTMLCanvasElement, size: number, n: Pos) => { const i = img.current, g = c.getContext("2d"); if (!i || !g) return; const k = size / VIEW; c.width = c.height = size; g.fillStyle = "#fff"; g.fillRect(0, 0, size, size); g.imageSmoothingQuality = "high"; g.translate(size / 2 + n.x * k, size / 2 + n.y * k); g.rotate((n.turn * Math.PI) / 2); const s = (size / Math.min(i.width, i.height)) * n.zoom; g.drawImage(i, (-i.width * s) / 2, (-i.height * s) / 2, i.width * s, i.height * s); }, []);
  useEffect(() => { let on = true; createImageBitmap(file, { imageOrientation: "from-image" }).then((b) => { if (!on) return; img.current = b; setP({ ...START }); setState("ready"); }).catch(() => on && setState("bad")); return () => { on = false; }; }, [file]);
  useEffect(() => { if (state === "ready" && cv.current) draw(cv.current, VIEW * 2, p); }, [p, state, draw]);
  const move = (f: (n: Pos) => Pos) => setP((n) => fit(f(n)));
  const spread = () => { const [a, b] = [...fingers.current.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const drag = (e: React.PointerEvent) => { const was = fingers.current.get(e.pointerId); if (!was) return; const k = VIEW / (cv.current?.clientWidth || VIEW); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.current.size === 1) move((n) => ({ ...n, x: n.x + (e.clientX - was.x) * k, y: n.y + (e.clientY - was.y) * k })); else { const d = spread(); if (gap.current) { const r = d / gap.current; move((n) => ({ ...n, zoom: n.zoom * r })); } gap.current = d; } };
  const up = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); gap.current = spread(); };
  const keys = (e: React.KeyboardEvent) => { const s: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }; const d = s[e.key]; if (d) { e.preventDefault(); move((n) => ({ ...n, x: n.x + d[0], y: n.y + d[1] })); } };
  const save = () => { const c = document.createElement("canvas"); draw(c, OUT, p); onDone(c.toDataURL("image/jpeg", 0.82)); };
  return <Modal title="Adjust your photo" onClose={onCancel}>{state === "bad" ? <><p role="alert">That photo could not be opened. Try a JPG or PNG.</p><button className="btn" autoFocus onClick={onCancel}>Close</button></> : <>
    <p className="small muted">Drag to move. Pinch or use the slider to zoom.</p>
    <div className="crop"><canvas ref={cv} tabIndex={0} role="img" aria-label="Your photo. Use the arrow keys to move it." onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); gap.current = spread(); }} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onWheel={(e) => move((n) => ({ ...n, zoom: n.zoom * (e.deltaY < 0 ? 1.08 : 0.93) }))} onKeyDown={keys} /></div>
    <div className="split"><ZoomOut size={22} aria-hidden /><input type="range" className="range" min={1} max={5} step={0.01} value={p.zoom} aria-label="Zoom" onChange={(e) => { const z = +e.target.value; move((n) => ({ ...n, zoom: z })); }} /><ZoomIn size={22} aria-hidden /><button className="iconbtn" style={{ margin: 0 }} aria-label="Turn the photo" onClick={() => move((n) => ({ ...n, turn: (n.turn + 1) % 4, x: 0, y: 0 }))}><RotateCw size={22} /></button></div>
    <button className="btn" disabled={state !== "ready"} onClick={save}>Use this photo</button><button className="btn quiet" onClick={onCancel}>Cancel</button></>}</Modal>;
}
