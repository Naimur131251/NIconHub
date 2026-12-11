"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Design, IconElement, ShapeType, TEMPLATES, designToJsx, designToSvg,
  elementInnerSvg, makeElement, toComponentName, toFileName, uid,
} from "./model";
import { readDesigns, writeDesigns, type SavedDesign } from "@/lib/designs";
import PublishDialog from "@/components/community/PublishDialog";

const SHAPES: { type: ShapeType; label: string; glyph: string }[] = [
  { type: "circle", label: "Circle", glyph: "●" },
  { type: "ellipse", label: "Ellipse", glyph: "⬭" },
  { type: "rect", label: "Rectangle", glyph: "■" },
  { type: "roundedRect", label: "Rounded rect", glyph: "▢" },
  { type: "triangle", label: "Triangle", glyph: "▲" },
  { type: "line", label: "Line", glyph: "─" },
  { type: "star", label: "Star", glyph: "★" },
  { type: "heart", label: "Heart", glyph: "♥" },
  { type: "hexagon", label: "Hexagon", glyph: "⬢" },
  { type: "diamond", label: "Diamond", glyph: "◆" },
  { type: "arrow", label: "Arrow", glyph: "➜" },
  { type: "text", label: "Text / letter", glyph: "T" },
];

const PRESETS = ["#ffffff", "#0a1931", "#e11d48", "#d946ef", "#7c3aed", "#2563eb",
  "#22d3ee", "#10b981", "#facc15", "#f59e0b", "#f97316", "#64748b", "#000000"];

const clone = (d: Design): Design => JSON.parse(JSON.stringify(d)) as Design;

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy"); ta.remove(); return ok;
  }
}

export default function IconCreator() {
  const [design, setDesign] = useState<Design>(() => clone(TEMPLATES[0].design));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<"select" | "pen">("select");
  const [showGrid, setShowGrid] = useState(true);
  const [iconName, setIconName] = useState("my-icon");
  const [penColor, setPenColor] = useState("#ffffff");
  const [penWidth, setPenWidth] = useState(5);
  const [draftPath, setDraftPath] = useState<{ x: number; y: number }[] | null>(null);
  const [saved, setSaved] = useState<SavedDesign[]>([]);
  const [notice, setNotice] = useState("");
  const [showPublish, setShowPublish] = useState(false);
  const past = useRef<Design[]>([]);
  const future = useRef<Design[]>([]);
  const [, forceHist] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number; before: Design; moved: boolean } | null>(null);
  const txBefore = useRef<Design | null>(null);

  const selected = design.elements.find((e) => e.id === selectedId) ?? null;

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time localStorage hydration after mount
      setSaved(readDesigns());
      // Handoff from My Collection: "Open in creator" loads that design once.
      const handoff = localStorage.getItem("niconhub-open-design-v1");
      if (handoff) {
        localStorage.removeItem("niconhub-open-design-v1");
        const parsed = JSON.parse(handoff) as { name?: string; design?: Design };
        if (parsed.design && Array.isArray(parsed.design.elements)) {
          setDesign(clone(parsed.design));
          if (parsed.name) setIconName(parsed.name);
          setSelectedId(null);
        }
      }
    } catch { /* ignore */ }
  }, []);

  const flash = (msg: string) => { setNotice(msg); setTimeout(() => setNotice(""), 2600); };

  /** Apply a change and record history. */
  const commit = useCallback((next: Design) => {
    setDesign((cur) => { past.current.push(clone(cur)); if (past.current.length > 80) past.current.shift(); future.current = []; return next; });
    forceHist((n) => n + 1);
  }, []);

  const undo = useCallback(() => {
    const prev = past.current.pop(); if (!prev) return;
    setDesign((cur) => { future.current.push(clone(cur)); return prev; });
    setSelectedId(null); forceHist((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    const next = future.current.pop(); if (!next) return;
    setDesign((cur) => { past.current.push(clone(cur)); return next; });
    setSelectedId(null); forceHist((n) => n + 1);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) { e.preventDefault(); deleteElement(selectedId); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const updateEl = (id: string, patch: Partial<IconElement>, record = false) => {
    const next = { ...design, elements: design.elements.map((e) => e.id === id ? { ...e, ...patch } : e) };
    if (record) commit(next); else setDesign(next);
  };
  // slider/color transaction: snapshot on focus/pointerdown, record on release
  const beginTx = () => { if (!txBefore.current) txBefore.current = clone(design); };
  const endTx = () => {
    if (txBefore.current && JSON.stringify(txBefore.current) !== JSON.stringify(design)) {
      past.current.push(txBefore.current); future.current = []; forceHist((n) => n + 1);
    }
    txBefore.current = null;
  };

  const addShape = (type: ShapeType) => {
    const el = makeElement(type, type === "text" ? {} : { x: 50 + (design.elements.length % 3) * 4 - 4, y: 50 });
    commit({ ...design, elements: [...design.elements, el] });
    setSelectedId(el.id); setTool("select");
  };

  function deleteElement(id: string) {
    commit({ ...design, elements: design.elements.filter((e) => e.id !== id) });
    if (selectedId === id) setSelectedId(null);
  }
  const duplicate = (id: string) => {
    const src = design.elements.find((e) => e.id === id); if (!src) return;
    const copy = { ...JSON.parse(JSON.stringify(src)) as IconElement, id: uid(), name: `${src.name} copy`, x: Math.min(92, src.x + 6), y: Math.min(92, src.y + 6) };
    commit({ ...design, elements: [...design.elements, copy] });
    setSelectedId(copy.id);
  };
  const reorder = (id: string, dir: 1 | -1) => {
    const idx = design.elements.findIndex((e) => e.id === id);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= design.elements.length) return;
    const els = [...design.elements];
    [els[idx], els[j]] = [els[j], els[idx]];
    commit({ ...design, elements: els });
  };

  const toArt = (e: React.PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const onCanvasDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (tool === "pen") { setDraftPath([toArt(e)]); return; }
    if (e.target === svgRef.current || (e.target as HTMLElement).dataset?.bg) setSelectedId(null);
  };
  const onCanvasMove = (e: React.PointerEvent) => {
    if (tool === "pen" && draftPath) {
      const p = toArt(e);
      const last = draftPath[draftPath.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) > 0.9) setDraftPath([...draftPath, p]);
      return;
    }
    const d = drag.current; if (!d) return;
    const p = toArt(e);
    d.moved = true;
    setDesign((cur) => ({
      ...cur,
      elements: cur.elements.map((el) => el.id === d.id
        ? { ...el, x: Math.round((d.origX + (p.x - d.startX)) * 10) / 10, y: Math.round((d.origY + (p.y - d.startY)) * 10) / 10 }
        : el),
    }));
  };
  const onCanvasUp = () => {
    if (tool === "pen" && draftPath) {
      if (draftPath.length > 1) {
        const cx = draftPath.reduce((s, p) => s + p.x, 0) / draftPath.length;
        const cy = draftPath.reduce((s, p) => s + p.y, 0) / draftPath.length;
        const el = makeElement("path", {
          x: Math.round(cx * 10) / 10, y: Math.round(cy * 10) / 10,
          w: 60, h: 60, stroke: penColor, strokeWidth: penWidth,
          points: draftPath.map((p) => ({ x: Math.round((p.x - cx) * 10) / 10, y: Math.round((p.y - cy) * 10) / 10 })),
        });
        commit({ ...design, elements: [...design.elements, el] });
        setSelectedId(el.id);
      }
      setDraftPath(null);
      return;
    }
    const d = drag.current;
    if (d?.moved) { past.current.push(d.before); future.current = []; forceHist((n) => n + 1); }
    drag.current = null;
  };

  const startDrag = (e: React.PointerEvent, el: IconElement) => {
    if (tool !== "select") return;
    e.stopPropagation();
    setSelectedId(el.id);
    const p = toArt(e);
    drag.current = { id: el.id, startX: p.x, startY: p.y, origX: el.x, origY: el.y, before: clone(design), moved: false };
  };

  const loadTemplate = (d: Design) => { commit(clone(d)); setSelectedId(null); };
  const clearCanvas = () => {
    if (!window.confirm("Clear the whole canvas?")) return;
    commit({ elements: [], background: design.background }); setSelectedId(null);
  };
  const remix = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    const shape = pick(["star", "heart", "hexagon", "diamond", "circle", "arrow"] as ShapeType[]);
    const bgShape = pick(["circle", "roundedRect", "hexagon"] as ShapeType[]);
    commit({
      background: "transparent",
      elements: [
        makeElement(bgShape, { w: 90, h: 90, radius: 22, fill: pick(PRESETS.slice(1)) }),
        makeElement(shape, { w: 52, h: 52, fill: pick(["#ffffff", "#facc15", "#22d3ee", "#0a1931"]) }),
      ],
    });
    setSelectedId(null);
  };

  const exportSvg = () => download(new Blob([designToSvg(design)], { type: "image/svg+xml" }), `${toFileName(iconName)}.svg`);
  const exportPng = () => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([designToSvg(design)], { type: "image/svg+xml" }));
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = 512; c.height = 512;
      c.getContext("2d")!.drawImage(img, 0, 0, 512, 512);
      URL.revokeObjectURL(url);
      c.toBlob((b) => b && download(b, `${toFileName(iconName)}.png`), "image/png");
    };
    img.src = url;
  };

  const persist = (list: SavedDesign[]) => { setSaved(list); writeDesigns(list); };
  const saveDesign = () => {
    const entry: SavedDesign = { id: uid(), name: iconName.trim() || "my-icon", updatedAt: Date.now(), design: clone(design) };
    persist([entry, ...saved]); flash("Design saved in this browser ✓");
  };

  const previewSvg = useMemo(() => designToSvg(design, 96), [design]);
  const checker = "bg-[repeating-conic-gradient(#1e293b_0%_25%,#0f172a_0%_50%)] bg-[length:16px_16px]";

  const slider = (label: string, value: number, min: number, max: number, step: number,
    onChange: (v: number) => void, suffix = "") => (
    <label className="block text-xs font-medium text-slate-400">
      <span className="mb-1 flex justify-between"><span>{label}</span><span className="text-slate-200">{Math.round(value * 100) / 100}{suffix}</span></span>
      <input type="range" min={min} max={max} step={step} value={value}
        onPointerDown={beginTx} onFocus={beginTx} onPointerUp={endTx} onBlur={endTx}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-fuchsia-500" />
    </label>
  );

  const colorRow = (label: string, value: string, onChange: (v: string) => void, allowNone: boolean) => (
    <div className="text-xs font-medium text-slate-400">
      <span className="mb-1.5 block">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {PRESETS.map((c) => (
          <button key={c} title={c} onClick={() => { beginTx(); onChange(c); setTimeout(endTx, 0); }}
            className={`h-8 w-8 rounded-md border sm:h-6 sm:w-6 ${value === c ? "border-fuchsia-400 ring-2 ring-fuchsia-500/50" : "border-white/20"}`}
            style={{ backgroundColor: c }} />
        ))}
        <input type="color" value={value === "none" || value === "transparent" ? "#ffffff" : value}
          onFocus={beginTx} onBlur={endTx} onChange={(e) => onChange(e.target.value)}
          className="h-8 w-10 cursor-pointer sm:h-6 sm:w-8 rounded-md border border-white/20 bg-transparent" title="Custom color" />
        {allowNone && (
          <button onClick={() => { beginTx(); onChange("none"); setTimeout(endTx, 0); }}
            className={`rounded-md border px-2 py-1 text-[11px] ${value === "none" ? "border-fuchsia-400 text-fuchsia-300" : "border-white/20 text-slate-300"}`}>
            None
          </button>
        )}
      </div>
    </div>
  );

  const btn = "rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40";
  const panel = "rounded-2xl border border-white/10 bg-white/[0.03] p-4";
  const panelTitle = "mb-3 text-xs font-bold uppercase tracking-wider text-slate-400";

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-24 pt-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            Icon <span className="bg-linear-to-r from-violet-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">Creator</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">Create and customize your own unique icon — shapes, text, freehand drawing, then export SVG, PNG or React code.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={undo} disabled={!past.current.length} title="Ctrl+Z">↩ Undo</button>
          <button className={btn} onClick={redo} disabled={!future.current.length} title="Ctrl+Shift+Z">↪ Redo</button>
          <button className={btn} onClick={remix}>🎲 Remix</button>
          <button className={btn} onClick={clearCanvas}>🗑 Clear</button>
        </div>
      </div>

      {notice && <div className="mb-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm text-emerald-300">{notice}</div>}

      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)_300px]">
        {/* Left: tools + templates */}
        <div className="order-2 space-y-5 lg:order-1">
          <section className={panel}>
            <h2 className={panelTitle}>Tools</h2>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <button onClick={() => setTool("select")} className={`${btn} ${tool === "select" ? "border-fuchsia-400/60 bg-fuchsia-500/15 text-white" : ""}`}>↖ Select</button>
              <button onClick={() => setTool("pen")} className={`${btn} ${tool === "pen" ? "border-fuchsia-400/60 bg-fuchsia-500/15 text-white" : ""}`}>✏️ Pen</button>
            </div>
            {tool === "pen" && (
              <div className="space-y-3">
                {colorRow("Pen color", penColor, setPenColor, false)}
                {slider("Pen width", penWidth, 1, 16, 0.5, setPenWidth)}
                <p className="text-[11px] leading-relaxed text-slate-500">Draw on the canvas with mouse or finger. Release to finish the stroke.</p>
              </div>
            )}
            <h2 className={`${panelTitle} mt-4`}>Add shape</h2>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-3">
              {SHAPES.map((s) => (
                <button key={s.type} onClick={() => addShape(s.type)} title={`Add ${s.label}`}
                  className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-1 py-2.5 text-[11px] font-medium text-slate-300 transition hover:border-fuchsia-400/50 hover:bg-fuchsia-500/10 hover:text-white">
                  <span className="text-lg leading-none text-fuchsia-300">{s.glyph}</span>{s.label.split(" ")[0]}
                </button>
              ))}
            </div>
          </section>

          <section className={panel}>
            <h2 className={panelTitle}>Templates</h2>
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-2">
              {TEMPLATES.map((t) => (
                <button key={t.id} onClick={() => loadTemplate(t.design)} title={t.label}
                  className="group rounded-xl border border-white/10 bg-white/5 p-2 transition hover:border-fuchsia-400/50">
                  <span className={`mx-auto block h-14 w-14 overflow-hidden rounded-lg ${checker}`}
                    dangerouslySetInnerHTML={{ __html: designToSvg(t.design, 56) }} />
                  <span className="mt-1.5 block text-[11px] font-medium text-slate-300 group-hover:text-white">{t.label}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Center: canvas */}
        <div className="order-1 lg:order-2">
          <div className={`${panel} p-3! sm:p-4!`}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} className="accent-fuchsia-500" />
                Grid
              </label>
              <span className="mx-1 hidden h-4 w-px bg-white/10 sm:block" />
              <span className="text-xs font-medium text-slate-400">Background:</span>
              <button onClick={() => commit({ ...design, background: "transparent" })}
                className={`rounded-md border px-2 py-1 text-[11px] ${design.background === "transparent" ? "border-fuchsia-400 text-fuchsia-300" : "border-white/20 text-slate-300"}`}>
                Transparent
              </button>
              {["#0a1931", "#ffffff", "#7c3aed", "#e11d48", "#facc15"].map((c) => (
                <button key={c} title={c} onClick={() => commit({ ...design, background: c })}
                  className={`h-8 w-8 rounded-md border sm:h-6 sm:w-6 ${design.background === c ? "border-fuchsia-400 ring-2 ring-fuchsia-500/50" : "border-white/20"}`}
                  style={{ backgroundColor: c }} />
              ))}
              <input type="color" title="Custom background"
                value={design.background === "transparent" ? "#0a1931" : design.background}
                onFocus={beginTx} onBlur={endTx}
                onChange={(e) => setDesign({ ...design, background: e.target.value })}
                className="h-8 w-10 cursor-pointer sm:h-6 sm:w-8 rounded-md border border-white/20 bg-transparent" />
              <span className="ml-auto hidden text-[11px] text-slate-500 sm:block">
                {tool === "pen" ? "Pen: draw on canvas" : "Drag elements to move · Delete key removes"}
              </span>
            </div>

            <div className={`relative mx-auto aspect-square w-full max-w-140 overflow-hidden rounded-2xl border border-white/15 ${design.background === "transparent" ? checker : ""}`}
              style={design.background !== "transparent" ? { backgroundColor: design.background } : undefined}>
              <svg ref={svgRef} viewBox="0 0 100 100" className={`h-full w-full touch-none ${tool === "pen" ? "cursor-crosshair" : ""}`}
                onPointerDown={onCanvasDown} onPointerMove={onCanvasMove} onPointerUp={onCanvasUp} onPointerLeave={onCanvasUp}>
                <rect data-bg="1" width="100" height="100" fill="transparent" />
                {showGrid && (
                  <g stroke="rgba(148,163,184,0.18)" strokeWidth="0.25" pointerEvents="none">
                    {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((n) => (
                      <g key={n}>
                        <line x1={n} y1="0" x2={n} y2="100" stroke={n === 50 ? "rgba(217,70,239,0.35)" : undefined} />
                        <line x1="0" y1={n} x2="100" y2={n} stroke={n === 50 ? "rgba(217,70,239,0.35)" : undefined} />
                      </g>
                    ))}
                  </g>
                )}
                {design.elements.filter((e) => !e.hidden).map((el) => (
                  <g key={el.id} transform={`translate(${el.x} ${el.y}) rotate(${el.rotation})`} opacity={el.opacity}
                    onPointerDown={(e) => startDrag(e, el)}
                    className={tool === "select" ? "cursor-move" : ""}
                    dangerouslySetInnerHTML={{ __html: elementInnerSvg(el) }} />
                ))}
                {selected && !selected.hidden && (
                  <rect x={selected.x - selected.w / 2 - 2} y={selected.y - selected.h / 2 - 2}
                    width={selected.w + 4} height={selected.h + 4} fill="none"
                    stroke="#e879f9" strokeWidth="0.7" strokeDasharray="2.5 1.8" pointerEvents="none"
                    transform={`rotate(${selected.rotation} ${selected.x} ${selected.y})`} />
                )}
                {draftPath && draftPath.length > 1 && (
                  <polyline points={draftPath.map((p) => `${p.x},${p.y}`).join(" ")} fill="none"
                    stroke={penColor} strokeWidth={penWidth} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />
                )}
              </svg>
              {design.elements.length === 0 && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <p className="max-w-60 text-sm text-slate-400">Empty canvas — add a shape, pick a template, or draw with the pen.</p>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-4">
              <span className="text-xs font-medium text-slate-400">Small-size check:</span>
              {[16, 24, 32, 48].map((s) => (
                <span key={s} className="flex flex-col items-center gap-1">
                  <span className={`block overflow-hidden rounded ${checker}`} style={{ width: s, height: s }}
                    dangerouslySetInnerHTML={{ __html: previewSvg.replace('width="96" height="96"', `width="${s}" height="${s}"`) }} />
                  <span className="text-[10px] text-slate-500">{s}px</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right: properties, layers, export, saved */}
        <div className="order-3 space-y-5">
          <section className={panel}>
            <h2 className={panelTitle}>Element</h2>
            {!selected ? (
              <p className="text-sm text-slate-500">Select an element on the canvas or in Layers to edit it.</p>
            ) : (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-semibold text-white">{selected.name}</span>
                  <div className="flex gap-1">
                    <button className={`${btn} px-2.5! py-2! text-xs`} title="Duplicate" onClick={() => duplicate(selected.id)}>⧉</button>
                    <button className={`${btn} px-2.5! py-2! text-xs`} title="Bring forward" onClick={() => reorder(selected.id, 1)}>↑</button>
                    <button className={`${btn} px-2.5! py-2! text-xs`} title="Send backward" onClick={() => reorder(selected.id, -1)}>↓</button>
                    <button className={`${btn} px-2.5! py-2! text-xs hover:border-rose-400/60! hover:text-rose-300`} title="Delete" onClick={() => deleteElement(selected.id)}>🗑</button>
                  </div>
                </div>
                {selected.type === "text" && (
                  <>
                    <label className="block text-xs font-medium text-slate-400">Text
                      <input value={selected.text ?? ""} maxLength={12}
                        onFocus={beginTx} onBlur={endTx}
                        onChange={(e) => updateEl(selected.id, { text: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-fuchsia-400/60" />
                    </label>
                    {slider("Font size", selected.fontSize ?? 52, 10, 96, 1, (v) => updateEl(selected.id, { fontSize: v }))}
                    <label className="block text-xs font-medium text-slate-400">Font weight
                      <select value={selected.fontWeight ?? 800}
                        onChange={(e) => updateEl(selected.id, { fontWeight: Number(e.target.value) }, true)}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-[#0b1220] px-3 py-2 text-sm text-white outline-none">
                        {[400, 600, 700, 800, 900].map((w) => <option key={w} value={w}>{w}</option>)}
                      </select>
                    </label>
                  </>
                )}
                {selected.type !== "text" && selected.type !== "path" && (
                  <>
                    {slider("Width", selected.w, 4, 100, 1, (v) => updateEl(selected.id, { w: v }))}
                    {slider("Height", selected.h, 4, 100, 1, (v) => updateEl(selected.id, { h: v }))}
                  </>
                )}
                {(selected.type === "rect" || selected.type === "roundedRect") &&
                  slider("Corner radius", selected.radius, 0, 40, 1, (v) => updateEl(selected.id, { radius: v }))}
                {slider("Rotation", selected.rotation, -180, 180, 1, (v) => updateEl(selected.id, { rotation: v }), "°")}
                {slider("Opacity", selected.opacity, 0.05, 1, 0.05, (v) => updateEl(selected.id, { opacity: v }))}
                {slider("Position X", selected.x, 0, 100, 0.5, (v) => updateEl(selected.id, { x: v }))}
                {slider("Position Y", selected.y, 0, 100, 0.5, (v) => updateEl(selected.id, { y: v }))}
                {colorRow("Fill", selected.fill, (v) => updateEl(selected.id, { fill: v }), true)}
                {colorRow("Stroke", selected.stroke, (v) => updateEl(selected.id, { stroke: v }), true)}
                {slider("Stroke width", selected.strokeWidth, 0, 16, 0.5, (v) => updateEl(selected.id, { strokeWidth: v }))}
              </div>
            )}
          </section>

          <section className={panel}>
            <h2 className={panelTitle}>Layers ({design.elements.length})</h2>
            {design.elements.length === 0
              ? <p className="text-sm text-slate-500">No elements yet.</p>
              : (
                <ul className="space-y-1.5">
                  {[...design.elements].reverse().map((el) => (
                    <li key={el.id}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-sm ${el.id === selectedId ? "border-fuchsia-400/60 bg-fuchsia-500/10 text-white" : "border-white/10 bg-white/5 text-slate-300"}`}>
                      <button className="flex-1 truncate text-left" onClick={() => setSelectedId(el.id)}>
                        <span className="mr-2 inline-block h-3 w-3 rounded-sm border border-white/25 align-middle"
                          style={{ backgroundColor: el.fill !== "none" ? el.fill : el.stroke !== "none" ? el.stroke : "transparent" }} />
                        {el.type === "text" ? `Text “${el.text ?? ""}”` : el.name}
                      </button>
                      <button title={el.hidden ? "Show" : "Hide"} className="px-2 py-1 text-slate-400 hover:text-white"
                        onClick={() => updateEl(el.id, { hidden: !el.hidden }, true)}>{el.hidden ? "🙈" : "👁"}</button>
                      <button title="Delete layer" className="px-2 py-1 text-slate-400 hover:text-rose-300"
                        onClick={() => deleteElement(el.id)}>✕</button>
                    </li>
                  ))}
                </ul>
              )}
          </section>

          <section className={panel}>
            <h2 className={panelTitle}>Export & save</h2>
            <label className="mb-3 block text-xs font-medium text-slate-400">Icon name
              <input value={iconName} onChange={(e) => setIconName(e.target.value)} placeholder="my-icon"
                className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-fuchsia-400/60" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button className={`${btn} border-fuchsia-400/50! bg-fuchsia-500/15! font-semibold text-white`} onClick={exportSvg}>⬇ SVG</button>
              <button className={`${btn} border-cyan-400/40! bg-cyan-500/10! font-semibold text-white`} onClick={exportPng}>⬇ PNG 512</button>
              <button className={btn} onClick={async () => flash(await copyText(designToSvg(design)) ? "SVG code copied ✓" : "Copy failed")}>Copy SVG</button>
              <button className={btn} onClick={async () => flash(await copyText(designToJsx(design, toComponentName(iconName))) ? "React component copied ✓" : "Copy failed")}>Copy JSX</button>
            </div>
            <button className={`${btn} mt-2 w-full`} onClick={saveDesign}>💾 Save design (this browser)</button>
            <button
              className={`${btn} mt-2 w-full border-cyan-400/50! bg-cyan-500/15! font-semibold text-white disabled:opacity-50`}
              disabled={design.elements.length === 0}
              onClick={() => setShowPublish(true)}
            >
              🌍 Publish to Community
            </button>
            {saved.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {saved.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-sm text-slate-300">
                    <span className={`block h-8 w-8 shrink-0 overflow-hidden rounded ${checker}`}
                      dangerouslySetInnerHTML={{ __html: designToSvg(s.design, 32) }} />
                    <span className="flex-1 truncate">{s.name}
                      <span className="block text-[10px] text-slate-500">{new Date(s.updatedAt).toLocaleDateString()}</span>
                    </span>
                    <button className="text-xs font-medium text-fuchsia-300 hover:text-fuchsia-200"
                      onClick={() => { commit(clone(s.design)); setIconName(s.name); setSelectedId(null); }}>Load</button>
                    <button className="px-2 py-1 text-slate-400 hover:text-rose-300" title="Delete saved design"
                      onClick={() => persist(saved.filter((x) => x.id !== s.id))}>✕</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      {showPublish && (
        <PublishDialog
          design={clone(design)}
          defaultTitle={iconName}
          returnTo="/create"
          onClose={() => setShowPublish(false)}
        />
      )}
    </div>
  );
}
