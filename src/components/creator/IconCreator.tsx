"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Design,
  IconElement,
  ShapeType,
  TEMPLATES,
  booleanElements,
  designToSvg,
  elementInnerSvg,
  multiPolyToPath,
  outlineStrokePoly,
  type BooleanOp,
  makeElement,
  toComponentName,
  toFileName,
  uid,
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

const PRESETS = [
  "#ffffff",
  "#0a1931",
  "#e11d48",
  "#d946ef",
  "#7c3aed",
  "#2563eb",
  "#22d3ee",
  "#10b981",
  "#facc15",
  "#f59e0b",
  "#f97316",
  "#64748b",
  "#000000",
];

interface Board {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  fillOpacity?: number; // board fill only, separate from board opacity
  hidden?: boolean;
  opacity?: number;
}
interface CanvasElement extends IconElement {
  boardId?: string | null;
  fontFamily?: string;
  blur?: number;
  shadow?: boolean;
  shadowX?: number;
  shadowY?: number;
  shadowBlur?: number;
  shadowColor?: string;
  shadowOpacity?: number;
  constraintH?: "left" | "center" | "right";
  constraintV?: "top" | "middle" | "bottom";
}
/** Canvas-coordinate design: element/board x/y/w/h are Penpot-like canvas px. */
interface LocalDesign extends Omit<Design, "elements"> {
  elements: CanvasElement[];
  boards?: Board[];
  /** Legacy single-board saves (pre multi-board). Migrated by toLocal(). */
  board?: Board | null;
  canvasV2?: boolean;
}
const clone = <T,>(d: T): T => JSON.parse(JSON.stringify(d)) as T;
const CANVAS_BG = "#B9C0C6";
const FONT_FAMILIES = [
  "Source Sans Pro",
  "Arial",
  "Helvetica",
  "Georgia",
  "Verdana",
  "Courier New",
  "Impact",
];

const insideBoard = (b: Board, x: number, y: number) =>
  Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2;
const boardAt = (boards: Board[], x: number, y: number) =>
  [...boards].reverse().find((b) => !b.hidden && insideBoard(b, x, y)) ?? null;

/** Old 100x100 design -> canvas px with a 420x420 board. */
function fromLegacy(d: Design): LocalDesign {
  const k = 4.2;
  const board: Board = {
    id: uid(),
    name: "Board",
    x: 210,
    y: 210,
    w: 420,
    h: 420,
    fill: d.background,
  };
  return {
    background: CANVAS_BG,
    canvasV2: true,
    boards: [board],
    elements: d.elements.map((e0) => {
      const e = e0 as CanvasElement;
      return {
        ...e,
        boardId: board.id,
        x: e.x * k,
        y: e.y * k,
        w: e.w * k,
        h: e.h * k,
        radius: e.radius * k,
        strokeWidth: e.strokeWidth * k,
        fontSize: e.fontSize ? e.fontSize * k : e.fontSize,
        blur: e.blur ? e.blur * k : e.blur,
        shadowX: e.shadowX ? e.shadowX * k : e.shadowX,
        shadowY: e.shadowY ? e.shadowY * k : e.shadowY,
        shadowBlur: e.shadowBlur ? e.shadowBlur * k : e.shadowBlur,
        points: e.points?.map((pt) => ({ x: pt.x * k, y: pt.y * k })),
      };
    }),
  };
}
function toLocal(d: Design): LocalDesign {
  const ld = d as LocalDesign;
  if (!ld.canvasV2) return fromLegacy(d);
  const boards = clone(ld.boards ?? (ld.board ? [ld.board] : []));
  return {
    ...clone(ld),
    boards,
    board: undefined,
    elements: ld.elements.map((e) => ({
      ...clone(e),
      boardId: e.boardId ?? boardAt(boards, e.x, e.y)?.id ?? null,
    })),
  };
}
/**
 * Canvas design -> normalized 100x100 icon design for export/publish/preview.
 * Export rule: selected board if one is selected, else the only board if
 * exactly one exists, else the bounding box of all visible elements.
 */
/** Scale a boolean/outline path (M/L/Z numbers) for export normalization. */
function scalePathD(d: string, sx: number, sy: number): string {
  let i = 0;
  return d.replace(/-?\d+(?:\.\d+)?/g, (n) => {
    const v = parseFloat(n) * (i++ % 2 === 0 ? sx : sy);
    return String(Math.round(v * 100) / 100);
  });
}
function normalize(d: LocalDesign, selectedBoardId?: string | null): Design {
  const boards = (d.boards ?? []).filter((b) => !b.hidden);
  const target =
    boards.find((b) => b.id === selectedBoardId) ??
    (boards.length === 1 ? boards[0] : null);
  const els = d.elements.filter((e) => !e.hidden);
  if (target) {
    const b = target,
      sx = 100 / b.w,
      sy = 100 / b.h;
    return {
      background: b.fill,
      backgroundOpacity: b.fillOpacity ?? 1,
      elements: els
        .filter((e) => e.boardId === b.id)
        .map((e) => ({
          ...e,
          x: (e.x - (b.x - b.w / 2)) * sx,
          y: (e.y - (b.y - b.h / 2)) * sy,
          w: e.w * sx,
          h: e.h * sy,
          radius: e.radius * sx,
          strokeWidth: e.strokeWidth * sx,
          fontSize: e.fontSize ? e.fontSize * sy : e.fontSize,
          blur: e.blur ? e.blur * sx : e.blur,
          shadowX: e.shadowX ? e.shadowX * sx : e.shadowX,
          shadowY: e.shadowY ? e.shadowY * sy : e.shadowY,
          shadowBlur: e.shadowBlur ? e.shadowBlur * sx : e.shadowBlur,
          points: e.points?.map((pt) => ({ x: pt.x * sx, y: pt.y * sy })),
          d: e.d ? scalePathD(e.d, sx, sy) : e.d,
        })),
    };
  }
  if (!els.length) return { elements: [], background: "transparent" };
  const minX = Math.min(...els.map((e) => e.x - e.w / 2));
  const maxX = Math.max(...els.map((e) => e.x + e.w / 2));
  const minY = Math.min(...els.map((e) => e.y - e.h / 2));
  const maxY = Math.max(...els.map((e) => e.y + e.h / 2));
  const k = 100 / Math.max(maxX - minX, maxY - minY, 1);
  const cx = (minX + maxX) / 2,
    cy = (minY + maxY) / 2;
  return {
    background: "transparent",
    elements: els.map((e) => ({
      ...e,
      x: 50 + (e.x - cx) * k,
      y: 50 + (e.y - cy) * k,
      w: e.w * k,
      h: e.h * k,
      radius: e.radius * k,
      strokeWidth: e.strokeWidth * k,
      fontSize: e.fontSize ? e.fontSize * k : e.fontSize,
      blur: e.blur ? e.blur * k : e.blur,
      shadowX: e.shadowX ? e.shadowX * k : e.shadowX,
      shadowY: e.shadowY ? e.shadowY * k : e.shadowY,
      shadowBlur: e.shadowBlur ? e.shadowBlur * k : e.shadowBlur,
      points: e.points?.map((pt) => ({ x: pt.x * k, y: pt.y * k })),
      d: e.d ? scalePathD(e.d, k, k) : e.d,
    })),
  };
}

/** Element markup honoring local-only props (font family, blur) that model.ts doesn't know. */
function canvasElementInnerSvg(el: CanvasElement): string {
  let html = elementInnerSvg(el);
  if (el.type === "text" && el.fontFamily) {
    html = html.replace("Arial, Helvetica, sans-serif", el.fontFamily);
  }
  return html;
}
/** CSS filter for an element: blur + Penpot-style drop shadow. */
function elementFilter(el: CanvasElement): string | undefined {
  const parts: string[] = [];
  if (el.blur) parts.push(`blur(${el.blur}px)`);
  if (el.shadow) {
    const hex = (el.shadowColor ?? "#000000").replace("#", "");
    const n = parseInt(hex.length === 6 ? hex : "000000", 16);
    const a = (el.shadowOpacity ?? 35) / 100;
    parts.push(
      `drop-shadow(${el.shadowX ?? 0}px ${el.shadowY ?? 4}px ${el.shadowBlur ?? 12}px rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a}))`,
    );
  }
  return parts.length ? parts.join(" ") : undefined;
}
function normalizedToSvg(design: Design, size = 512): string {
  let svg = designToSvg(design, size);
  const families = design.elements
    .filter((e) => !e.hidden && e.type === "text")
    .map((e) => (e as CanvasElement).fontFamily ?? "Arial");
  let i = 0;
  svg = svg.replace(
    /Arial, Helvetica, sans-serif/g,
    () => families[i++] ?? "Arial",
  );
  const filters = design.elements
    .filter((e) => !e.hidden)
    .map((e) => elementFilter(e as CanvasElement));
  let j = 0;
  svg = svg.replace(/<g transform=/g, () => {
    const f = filters[j++];
    return f ? `<g style="filter:${f}" transform=` : "<g transform=";
  });
  return svg;
}
function normalizedToJsx(design: Design, componentName: string): string {
  const inner = normalizedToSvg(design)
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>$/, "")
    .replace(/stroke-width=/g, "strokeWidth=")
    .replace(/stroke-linejoin=/g, "strokeLinejoin=")
    .replace(/stroke-linecap=/g, "strokeLinecap=")
    .replace(/fill-rule=/g, "fillRule=")
    .replace(/font-family=/g, "fontFamily=")
    .replace(/font-size=/g, "fontSize=")
    .replace(/font-weight=/g, "fontWeight=")
    .replace(/text-anchor=/g, "textAnchor=")
    .replace(/dominant-baseline=/g, "dominantBaseline=");
  return `export default function ${componentName}({ size = 24 }: { size?: number }) {\n  return (\n    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">\n      ${inner}\n    </svg>\n  );\n}\n`;
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** Parse "#FF8800" / "FF8800" / "F80" / "#f80" -> "#ff8800", else null. */
function parseHexColor(raw: string): string | null {
  const v = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(v))
    return `#${v
      .split("")
      .map((c) => c + c)
      .join("")
      .toLowerCase()}`;
  if (/^[0-9a-fA-F]{6}$/.test(v)) return `#${v.toLowerCase()}`;
  return null;
}

/**
 * Hex field with local text state while typing (a purely controlled input
 * resets mid-typing because intermediate values don't parse). Applies a
 * valid 3/6-digit hex (with or without #) on Enter or blur; invalid text
 * reverts on blur, Escape reverts immediately.
 */
function HexInput({
  value,
  placeholder,
  ariaLabel,
  onApply,
  beginTx,
  endTx,
  className,
}: {
  value: string;
  placeholder: string;
  ariaLabel: string;
  onApply: (hex: string) => void;
  beginTx: () => void;
  endTx: () => void;
  className: string;
}) {
  const shown =
    value === "none" || value === "transparent"
      ? ""
      : value.replace("#", "").toUpperCase();
  const [text, setText] = useState(shown);
  const [focused, setFocused] = useState(false);
  const apply = (raw: string) => {
    const parsed = parseHexColor(raw);
    if (parsed && parsed !== value.toLowerCase()) onApply(parsed);
    return parsed;
  };
  return (
    <input
      aria-label={ariaLabel}
      value={focused ? text : shown}
      placeholder={placeholder}
      maxLength={7}
      spellCheck={false}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="characters"
      onFocus={(e) => {
        setText(shown);
        setFocused(true);
        beginTx();
        e.currentTarget.select();
      }}
      onChange={(e) =>
        setText(e.target.value.replace(/[^0-9a-fA-F#]/g, "").slice(0, 7))
      }
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          apply(text);
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          e.preventDefault();
          setText(shown);
          e.currentTarget.blur();
        }
      }}
      onBlur={() => {
        setFocused(false);
        if (!apply(text)) setText(shown);
        endTx();
      }}
      className={className}
    />
  );
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const parsed = parseHexColor(hex) ?? "#ffffff";
  const n = parseInt(parsed.slice(1), 16);
  const r = ((n >> 16) & 255) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}
function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s,
    x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
    m = v - c;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  const to = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

/**
 * Swatch button + custom picker popover (saturation/value gradient + hue
 * slider + presets). Replaces the native <input type="color">, whose OS
 * picker could close on interaction and drop the element selection.
 * Pointer events inside the popover never reach the canvas.
 */
function ColorPickerButton({
  value,
  label,
  onChange,
  beginTx,
  endTx,
  className,
}: {
  value: string;
  label: string;
  onChange: (hex: string) => void;
  beginTx: () => void;
  endTx: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hsvState, setHsv] = useState<{
    h: number;
    s: number;
    v: number;
  } | null>(null);
  const hsv = hsvState ?? hexToHsv(value);
  const rootRef = useRef<HTMLSpanElement>(null);
  const popRef = useRef<HTMLSpanElement>(null);
  const dragging = useRef(false);
  // Fixed-position popover: the collapsible sections / side panel have
  // overflow-hidden, which clipped an absolutely-positioned picker to a
  // thin bar. Position from the swatch rect, flip up near the bottom.
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const placePicker = () => {
    const r = rootRef.current?.getBoundingClientRect();
    if (!r) return;
    const W = 208,
      H = 232;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - W - 8);
    const top =
      r.bottom + 8 + H <= window.innerHeight
        ? r.bottom + 8
        : Math.max(8, r.top - H - 8);
    setPos({ left, top });
  };
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !popRef.current?.contains(t))
        setOpen(false);
    };
    const onScrollResize = () => placePicker();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDoc, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onScrollResize);
    document.addEventListener("scroll", onScrollResize, true);
    return () => {
      document.removeEventListener("pointerdown", onDoc, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onScrollResize);
      document.removeEventListener("scroll", onScrollResize, true);
    };
  }, [open]);
  const pickFromGradient = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const s = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const v =
      1 - Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const next = { ...hsv, s, v };
    setHsv(next);
    onChange(hsvToHex(next.h, next.s, next.v));
  };
  const swatch =
    value === "none" || value === "transparent" ? "#ffffff" : value;
  return (
    <span ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        title={`${label} color`}
        aria-label={`${label} color`}
        aria-expanded={open}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => {
          setHsv(null);
          if (!open) placePicker();
          setOpen((o) => !o);
        }}
        className={
          className ??
          "block h-5 w-5 cursor-pointer rounded border border-white/25"
        }
        style={{ backgroundColor: swatch }}
      />
      {open && pos && (
        <span
          ref={popRef}
          className="fixed z-50 block w-52 rounded-lg border border-white/10 bg-[#101012] p-3 shadow-2xl"
          style={{ left: pos.left, top: pos.top }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            role="slider"
            aria-label={`${label} saturation and brightness`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.v * 100)}
            aria-valuetext={hsvToHex(hsv.h, hsv.s, hsv.v)}
            className="relative h-32 w-full cursor-crosshair touch-none rounded-md"
            style={{
              background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hsvToHex(hsv.h, 1, 1)})`,
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              dragging.current = true;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              beginTx();
              pickFromGradient(e);
            }}
            onPointerMove={(e) => {
              if (dragging.current) pickFromGradient(e);
            }}
            onPointerUp={() => {
              dragging.current = false;
              endTx();
            }}
            onPointerCancel={() => {
              dragging.current = false;
              endTx();
            }}
          >
            <span
              className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
              style={{
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
                backgroundColor: hsvToHex(hsv.h, hsv.s, hsv.v),
              }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={Math.round(hsv.h)}
            aria-label={`${label} hue`}
            onPointerDown={(e) => {
              e.stopPropagation();
              beginTx();
            }}
            onPointerUp={endTx}
            onChange={(e) => {
              const next = { ...hsv, h: Number(e.target.value) };
              setHsv(next);
              onChange(hsvToHex(next.h, next.s, next.v));
            }}
            className="mt-3 w-full cursor-ew-resize accent-teal-300"
            style={{
              background:
                "linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)",
              height: 12,
              borderRadius: 6,
              appearance: "none",
            }}
          />
          <span className="mt-3 grid grid-cols-7 gap-1.5">
            {PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                aria-label={`Color ${c}`}
                onClick={() => {
                  beginTx();
                  onChange(c);
                  setHsv(hexToHsv(c));
                  setTimeout(endTx, 0);
                }}
                className={`h-5 w-5 rounded-full border ${value === c ? "border-[#00d9c0] ring-1 ring-[#00d9c0]" : "border-white/25"}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </span>
        </span>
      )}
    </span>
  );
}

/** SVG lock: open shackle + gray when unlocked, closed + teal when locked. */
function LockIcon({ locked }: { locked: boolean }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      className={locked ? "text-[#00d9c0]" : ""}
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      {locked ? (
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      ) : (
        <path d="M8 11V7a4 4 0 0 1 7.8-1.3" />
      )}
    </svg>
  );
}
function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      {hidden && <path d="M3 3l18 18" />}
    </svg>
  );
}

export default function IconCreator() {
  const [design, setDesign] = useState<LocalDesign>({
    elements: [],
    background: CANVAS_BG,
    boards: [],
    canvasV2: true,
  });
  const [selectedId, setSelectedIdState] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  /** Single-select (clears any multi-selection). */
  const setSelectedId = (id: string | null) => {
    setSelectedIdState(id);
    setSelectedIds(id ? [id] : []);
  };
  /** Shift+click: add/remove from the multi-selection (Boolean). */
  const toggleSelect = (id: string) => {
    setSelectedIds((cur) => {
      const next = cur.includes(id)
        ? cur.filter((x) => x !== id)
        : [...cur, id];
      setSelectedIdState(next.length ? next[next.length - 1] : null);
      return next;
    });
  };
  const [tool, setTool] = useState<
    "select" | "pen" | "board" | "shape" | "text"
  >("select");
  const [armedShape, setArmedShape] = useState<ShapeType>("rect");
  const [cam, setCam] = useState({ x: 0, y: 0 });
  const [drawPreview, setDrawPreview] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [snapPixel, setSnapPixel] = useState(true);
  const [showKeylines, setShowKeylines] = useState(false);
  const [iconName, setIconName] = useState("my-icon");
  const [penColor, setPenColor] = useState("#ffffff");
  const [penWidth, setPenWidth] = useState(6);
  const [draftPath, setDraftPath] = useState<{ x: number; y: number }[] | null>(
    null,
  );
  const [saved, setSaved] = useState<SavedDesign[]>([]);
  const [notice, setNotice] = useState("");
  const [showPublish, setShowPublish] = useState(false);
  // AI assistant (Gemini via /api/ai/icon): generate a new icon board
  // from a prompt, or spin a fresh variation of the same idea.
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState<"" | "generate" | "another">("");
  const [aiError, setAiError] = useState("");
  const [aiStyle, setAiStyle] = useState("rich");
  const [aiModel, setAiModel] = useState(
    () =>
      (typeof window !== "undefined" &&
        localStorage.getItem("niconhub-ai-model")) ||
      "auto",
  );
  const aiDirectionRef = useRef(-1);
  // In-app dialog (never browser dialogs)
  const [dialog, setDialog] = useState<{
    title: string;
    message?: string;
    inputLabel?: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: (value: string) => void;
  } | null>(null);
  const [dialogValue, setDialogValue] = useState("");
  const openDialog = (d: NonNullable<typeof dialog>, initial = "") => {
    setDialogValue(initial);
    setDialog(d);
  };
  const [zoom, setZoom] = useState(1);
  const [shapeMenu, setShapeMenu] = useState(false);
  const [boardMenu, setBoardMenu] = useState(false);
  const [lastShape, setLastShape] = useState<ShapeType>("rect");
  const [leftTab, setLeftTab] = useState<"layers" | "templates" | "saved">(
    "layers",
  );
  const [rightTab, setRightTab] = useState<"design" | "preview" | "export">(
    "design",
  );
  const [layerQuery, setLayerQuery] = useState("");
  const [layerSearchOpen, setLayerSearchOpen] = useState(false);
  const router = useRouter();
  const [fileMenu, setFileMenu] = useState(false);
  const [zoomMenu, setZoomMenu] = useState(false);
  const [palette, setPalette] = useState<"color" | "text" | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({
    x: null,
    y: null,
  });
  const [collapsedBoards, setCollapsedBoards] = useState<string[]>([]);
  // Penpot collapsible sections: open/closed remembered for the session.
  const [openSec, setOpenSec] = useState<Record<string, boolean>>({
    pages: true,
    page1: true,
    templates: true,
    colors: true,
    typographies: true,
    saved: true,
    layout: true,
    constraints: true,
    fill: true,
    stroke: true,
    shadow: false,
    blur: false,
    export: true,
    typography: true,
    boolean: true,
    preview: true,
    exportSave: true,
  });
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [includeImages, setIncludeImages] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const past = useRef<LocalDesign[]>([]);
  const future = useRef<LocalDesign[]>([]);
  const [, forceHist] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    before: LocalDesign;
    moved: boolean;
    children?: { id: string; x: number; y: number }[];
  } | null>(null);
  const resize = useRef<{
    id: string;
    pointerId: number;
    sx: number;
    sy: number;
    orig: { x: number; y: number; w: number; h: number };
    before: LocalDesign;
    moved: boolean;
  } | null>(null);
  const pan = useRef<{
    startX: number;
    startY: number;
    camX: number;
    camY: number;
  } | null>(null);
  const draw = useRef<{
    startX: number;
    startY: number;
    pointerId: number;
  } | null>(null);
  const draftPathRef = useRef<{ x: number; y: number }[] | null>(null);
  const txBefore = useRef<LocalDesign | null>(null);

  const boards = design.boards ?? [];
  const selected = design.elements.find((e) => e.id === selectedId) ?? null;
  const selectedBoard = boards.find((b) => b.id === selectedId) ?? null;
  const selBox = selected ?? selectedBoard;
  const editingText =
    design.elements.find((e) => e.id === editingTextId && e.type === "text") ??
    null;

  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left,
        py = e.clientY - rect.top;
      setZoom((z) => {
        const nz = Math.min(
          4,
          Math.max(
            0.1,
            Math.round((z + (e.deltaY < 0 ? 0.1 : -0.1)) * 100) / 100,
          ),
        );
        setCam((c) => ({
          x: px - (px - c.x) * (nz / z),
          y: py - (py - c.y) * (nz / z),
        }));
        return nz;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    try {
      setSaved(readDesigns());
      // Handoff from My Collection: "Open in creator" loads that design once.
      const handoff = localStorage.getItem("niconhub-open-design-v1");
      if (handoff) {
        localStorage.removeItem("niconhub-open-design-v1");
        const parsed = JSON.parse(handoff) as {
          name?: string;
          design?: Design;
        };
        if (parsed.design && Array.isArray(parsed.design.elements)) {
          setDesign(toLocal(parsed.design));
          centerContent(toLocal(parsed.design));
          if (parsed.name) setIconName(parsed.name);
          setSelectedId(null);
        }
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-time localStorage hydration after mount
  }, []);

  const centerContent = (d: LocalDesign) => {
    const el = canvasWrapRef.current;
    const boxes = [...(d.boards ?? []), ...d.elements];
    if (!el || !boxes.length) return;
    const minX = Math.min(...boxes.map((b) => b.x - b.w / 2));
    const maxX = Math.max(...boxes.map((b) => b.x + b.w / 2));
    const minY = Math.min(...boxes.map((b) => b.y - b.h / 2));
    const maxY = Math.max(...boxes.map((b) => b.y + b.h / 2));
    setCam({
      x: el.clientWidth / 2 - ((minX + maxX) / 2) * zoom,
      y: el.clientHeight / 2 - ((minY + maxY) / 2) * zoom,
    });
  };
  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2600);
  };

  /** Apply a change and record history. */
  const commit = useCallback((next: LocalDesign) => {
    setDesign((cur) => {
      past.current.push(clone(cur));
      if (past.current.length > 80) past.current.shift();
      future.current = [];
      return next;
    });
    forceHist((n) => n + 1);
  }, []);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    setDesign((cur) => {
      future.current.push(clone(cur));
      return prev;
    });
    setSelectedId(null);
    forceHist((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    setDesign((cur) => {
      past.current.push(clone(cur));
      return next;
    });
    setSelectedId(null);
    forceHist((n) => n + 1);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        t.tagName === "INPUT" ||
        t.tagName === "TEXTAREA" ||
        t.tagName === "SELECT"
      )
        return;
      if (e.key === " ") {
        e.preventDefault();
        setSpaceDown(true);
        return;
      }
      if (e.key === "Escape") {
        setShapeMenu(false);
        setBoardMenu(false);
        setAiOpen(false);
        setFileMenu(false);
        setZoomMenu(false);
        setPalette(null);
        setEditingTextId(null);
        setTool("select");
        setDrawPreview(null);
        draw.current = null;
        draftPathRef.current = null;
        setDraftPath(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        if (selectedIds.length > 1) {
          commit({
            ...design,
            elements: design.elements.filter(
              (el) => !selectedIds.includes(el.id),
            ),
          });
          setSelectedId(null);
        } else if (boards.some((b) => b.id === selectedId))
          deleteBoard(selectedId);
        else deleteElement(selectedId);
      } else if (e.shiftKey && e.key.toLowerCase() === "c") setTool("pen");
      else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "v") setTool("select");
        else if (k === "p") setTool("pen");
        else if (k === "r") armShape("rect");
        else if (k === "o") armShape("circle");
        else if (k === "t") {
          setTool("text");
        } else if (k === "l") armShape("line");
        else if (k === "s") armShape("star");
        else if (k === "h") armShape("heart");
        else if (k === "g") setShowGrid((g) => !g);
        else if (k === "b") setTool("board");
        else if (k === "0") setZoom(1);
        else if (k === "=" || k === "+")
          setZoom((z) => Math.min(4, Math.round((z + 0.1) * 100) / 100));
        else if (k === "-")
          setZoom((z) => Math.max(0.1, Math.round((z - 0.1) * 100) / 100));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " ") setSpaceDown(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  });

  const updateEl = (
    id: string,
    patch: Partial<CanvasElement>,
    record = false,
  ) => {
    const next = {
      ...design,
      elements: design.elements.map((e) =>
        e.id === id ? { ...e, ...patch } : e,
      ),
    };
    if (record) commit(next);
    else setDesign(next);
  };
  // slider/color transaction: snapshot on focus/pointerdown, record on release
  const beginTx = () => {
    if (!txBefore.current) txBefore.current = clone(design);
  };
  const endTx = () => {
    if (
      txBefore.current &&
      JSON.stringify(txBefore.current) !== JSON.stringify(design)
    ) {
      past.current.push(txBefore.current);
      future.current = [];
      forceHist((n) => n + 1);
    }
    txBefore.current = null;
  };

  /** Penpot style: choosing a shape only arms the tool; user drags on canvas to draw it. */
  const armShape = (type: ShapeType) => {
    setArmedShape(type);
    setLastShape(type);
    setTool(type === "text" ? "text" : "shape");
    setShapeMenu(false);
    setBoardMenu(false);
  };

  const updateBoard = (id: string, patch: Partial<Board>, record = false) => {
    const next = {
      ...design,
      boards: boards.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    };
    if (record) commit(next);
    else setDesign(next);
  };
  function deleteBoard(id: string) {
    // Board removed; its elements stay on the page (unparented) so work isn't lost.
    commit({
      ...design,
      boards: boards.filter((b) => b.id !== id),
      elements: design.elements.map((e) =>
        e.boardId === id ? { ...e, boardId: null } : e,
      ),
    });
    if (selectedId === id) setSelectedId(null);
  }
  function deleteElement(id: string) {
    commit({ ...design, elements: design.elements.filter((e) => e.id !== id) });
    if (selectedId === id) setSelectedId(null);
  }
  const duplicate = (id: string) => {
    const src = design.elements.find((e) => e.id === id);
    if (!src) return;
    const copy = {
      ...clone(src),
      id: uid(),
      name: `${src.name} copy`,
      x: src.x + 24,
      y: src.y + 24,
    };
    commit({ ...design, elements: [...design.elements, copy] });
    setSelectedId(copy.id);
  };
  /** Boolean over the multi-selection (selection order; subtract = first - rest). */
  const applyBoolean = (op: BooleanOp) => {
    const els = selectedIds
      .map((id) => design.elements.find((e) => e.id === id))
      .filter((e): e is CanvasElement => !!e);
    if (els.length < 2) return;
    if (els.some((e) => e.type === "text" || e.type === "image")) {
      flash("Boolean works on shapes - text/image can't be combined");
      return;
    }
    const result = multiPolyToPath(booleanElements(els, op) ?? []);
    if (!result) {
      flash(
        op === "intersect"
          ? "No overlap - nothing to keep"
          : "Boolean produced an empty shape",
      );
      return;
    }
    const first = els[0];
    const names: Record<BooleanOp, string> = {
      union: "Union", subtract: "Subtract",
      intersect: "Intersect", exclude: "Exclude",
    };
    const el: CanvasElement = {
      ...makeElement("path", {
        x: result.x, y: result.y, w: result.w, h: result.h,
        fill: first.fill !== "none" ? first.fill : first.stroke,
        fillOpacity: first.fillOpacity,
        stroke: "none", strokeWidth: 0, rotation: 0,
        opacity: first.opacity,
      }),
      name: names[op],
      d: result.d,
      boardId: first.boardId ?? null,
    };
    const insertAt = Math.max(
      ...els.map((e) => design.elements.findIndex((x) => x.id === e.id)),
    );
    const kept = design.elements.filter((e) => !selectedIds.includes(e.id));
    kept.splice(Math.min(insertAt, kept.length), 0, el);
    commit({ ...design, elements: kept });
    setSelectedId(el.id);
    flash(`${names[op]} done - Ctrl+Z to undo`);
  };
  /** Convert the selected element's stroke into a filled path. */
  const applyOutlineStroke = () => {
    if (!selected) return;
    const result = multiPolyToPath(outlineStrokePoly(selected) ?? []);
    if (!result) {
      flash("Nothing to outline - give it a stroke first");
      return;
    }
    const strokeColor =
      selected.type === "line" && selected.stroke === "none"
        ? selected.fill
        : selected.stroke;
    const el: CanvasElement = {
      ...makeElement("path", {
        x: result.x, y: result.y, w: result.w, h: result.h,
        fill: strokeColor, fillOpacity: selected.strokeOpacity,
        stroke: "none", strokeWidth: 0, rotation: 0,
        opacity: selected.opacity,
      }),
      name: `${selected.name} outline`,
      d: result.d,
      boardId: selected.boardId ?? null,
    };
    const idx = design.elements.findIndex((e) => e.id === selected.id);
    const els = [...design.elements];
    if (
      selected.fill !== "none" &&
      selected.type !== "line" &&
      selected.type !== "path"
    ) {
      els[idx] = { ...selected, stroke: "none" };
      els.splice(idx + 1, 0, el);
    } else {
      els[idx] = el;
    }
    commit({ ...design, elements: els });
    setSelectedId(el.id);
    flash("Stroke outlined - Ctrl+Z to undo");
  };
  const reorder = (id: string, dir: 1 | -1) => {
    const idx = design.elements.findIndex((e) => e.id === id);
    if (idx < 0) return;
    let j = idx + dir;
    while (
      j >= 0 &&
      j < design.elements.length &&
      (design.elements[j].boardId ?? null) !==
        (design.elements[idx].boardId ?? null)
    )
      j += dir;
    if (j < 0 || j >= design.elements.length) return;
    const els = [...design.elements];
    [els[idx], els[j]] = [els[j], els[idx]];
    commit({ ...design, elements: els });
  };
  const renameLayer = (id: string, current: string) => {
    openDialog(
      {
        title: "Rename layer",
        inputLabel: "Layer name",
        confirmLabel: "Rename",
        onConfirm: (name) => {
          if (!name.trim()) return;
          if (boards.some((b) => b.id === id))
            updateBoard(id, { name: name.trim() }, true);
          else updateEl(id, { name: name.trim() }, true);
        },
      },
      current,
    );
  };
  /** Penpot LAYOUT align: align selected element inside its board (or page bbox). */
  const alignSelected = (
    mode: "left" | "center" | "right" | "top" | "middle" | "bottom",
  ) => {
    if (!selected) return;
    const parent = boards.find((b) => b.id === selected.boardId);
    const frame =
      parent ??
      (design.elements.length
        ? {
            x:
              (Math.min(...design.elements.map((e) => e.x - e.w / 2)) +
                Math.max(...design.elements.map((e) => e.x + e.w / 2))) /
              2,
            y:
              (Math.min(...design.elements.map((e) => e.y - e.h / 2)) +
                Math.max(...design.elements.map((e) => e.y + e.h / 2))) /
              2,
            w:
              Math.max(...design.elements.map((e) => e.x + e.w / 2)) -
              Math.min(...design.elements.map((e) => e.x - e.w / 2)),
            h:
              Math.max(...design.elements.map((e) => e.y + e.h / 2)) -
              Math.min(...design.elements.map((e) => e.y - e.h / 2)),
          }
        : null);
    if (!frame) return;
    const patch: Partial<CanvasElement> = {};
    if (mode === "left")
      patch.x = Math.round(frame.x - frame.w / 2 + selected.w / 2);
    if (mode === "center") patch.x = Math.round(frame.x);
    if (mode === "right")
      patch.x = Math.round(frame.x + frame.w / 2 - selected.w / 2);
    if (mode === "top")
      patch.y = Math.round(frame.y - frame.h / 2 + selected.h / 2);
    if (mode === "middle") patch.y = Math.round(frame.y);
    if (mode === "bottom")
      patch.y = Math.round(frame.y + frame.h / 2 - selected.h / 2);
    updateEl(selected.id, patch, true);
  };

  /** Screen pointer -> canvas px (Penpot document coordinates). */
  const toCanvas = (e: React.PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left - cam.x) / zoom,
      y: (e.clientY - rect.top - cam.y) / zoom,
    };
  };

  // Penpot-style snapping: board edges/center + other elements' edges/centers.
  const snapTargets = (excludeId: string) => {
    const xs: number[] = [],
      ys: number[] = [];
    for (const b of boards) {
      if (b.id === excludeId || b.hidden) continue;
      xs.push(b.x - b.w / 2, b.x, b.x + b.w / 2);
      ys.push(b.y - b.h / 2, b.y, b.y + b.h / 2);
    }
    for (const el of design.elements) {
      if (el.id === excludeId || el.hidden) continue;
      xs.push(el.x - el.w / 2, el.x, el.x + el.w / 2);
      ys.push(el.y - el.h / 2, el.y, el.y + el.h / 2);
    }
    return { xs, ys };
  };
  const SNAP = 6 / zoom; // ~6 screen px
  /** Snap to Pixel: whole canvas px when on (default), free decimals when off. */
  const rp = (v: number) =>
    snapPixel ? Math.round(v) : Math.round(v * 100) / 100;
  const snapMove = (
    id: string,
    box: { w: number; h: number },
    nx: number,
    ny: number,
  ) => {
    const { xs, ys } = snapTargets(id);
    let gx: number | null = null,
      gy: number | null = null,
      bestX = SNAP,
      bestY = SNAP;
    for (const t of xs)
      for (const off of [-box.w / 2, 0, box.w / 2]) {
        const d = Math.abs(nx + off - t);
        if (d < bestX) {
          bestX = d;
          gx = t;
          nx = t - off;
        }
      }
    for (const t of ys)
      for (const off of [-box.h / 2, 0, box.h / 2]) {
        const d = Math.abs(ny + off - t);
        if (d < bestY) {
          bestY = d;
          gy = t;
          ny = t - off;
        }
      }
    return { x: nx, y: ny, gx, gy };
  };

  const createFromDraw = (
    box: { x: number; y: number; w: number; h: number },
    raw: { dx: number; dy: number },
  ) => {
    const parentId = boardAt(boards, box.x, box.y)?.id ?? null;
    if (tool === "board") {
      const used = new Set(boards.map((b) => b.name));
      let name = "Board";
      for (let n = 2; used.has(name); n++) name = `Board ${n}`;
      const b: Board = {
        id: uid(),
        name,
        x: rp(box.x),
        y: rp(box.y),
        w: Math.max(20, rp(box.w)),
        h: Math.max(20, rp(box.h)),
        fill: "#ffffff",
      };
      commit({
        ...design,
        boards: [...boards, b],
        elements: design.elements.map((e) =>
          !e.boardId && insideBoard(b, e.x, e.y) ? { ...e, boardId: b.id } : e,
        ),
      });
      setSelectedId(b.id);
    } else if (tool === "text") {
      const el: CanvasElement = {
        ...makeElement("text", {
          x: rp(box.x),
          y: rp(box.y),
          w: Math.max(40, rp(box.w)),
          h: Math.max(40, rp(box.h)),
          text: "Text",
          fill: "#111827",
          fontSize: Math.round(Math.max(16, Math.min(72, box.h * 0.5))),
          fontWeight: 400,
        }),
        boardId: parentId,
        fontFamily: "Source Sans Pro",
      };
      commit({ ...design, elements: [...design.elements, el] });
      setSelectedId(el.id);
      setEditingTextId(el.id);
    } else if (tool === "shape") {
      const type = armedShape;
      const patch: Partial<IconElement> = {
        x: rp(box.x),
        y: rp(box.y),
        w: Math.max(8, rp(box.w)),
        h: Math.max(8, rp(box.h)),
        fill: "#b6b6b6",
        strokeWidth: 5,
        radius:
          type === "roundedRect" ? Math.min(24, Math.max(6, box.w * 0.14)) : 0,
      };
      if (type === "line") {
        patch.w = Math.max(8, Math.round(Math.hypot(raw.dx, raw.dy)));
        patch.h = 8;
        patch.rotation = Math.round(
          (Math.atan2(raw.dy, raw.dx) * 180) / Math.PI,
        );
        patch.strokeWidth = 7;
        patch.fill = "none";
        patch.stroke = "#111827";
      }
      if (type === "circle") {
        const d = Math.max(patch.w!, patch.h!);
        patch.w = d;
        patch.h = d;
      }
      const el: CanvasElement = {
        ...makeElement(type, patch),
        boardId: parentId,
      };
      commit({ ...design, elements: [...design.elements, el] });
      setSelectedId(el.id);
    }
    setTool("select");
  };

  const onCanvasDown = (e: React.PointerEvent) => {
    if (spaceDown || e.button !== 0) return;
    if (tool !== "select") e.preventDefault();
    svgRef.current?.setPointerCapture?.(e.pointerId);
    const p = toCanvas(e);
    if (tool === "pen") {
      draftPathRef.current = [p];
      setDraftPath([p]);
      return;
    }
    if (tool === "shape" || tool === "board" || tool === "text") {
      draw.current = { startX: p.x, startY: p.y, pointerId: e.pointerId };
      setDrawPreview({ x: p.x, y: p.y, w: 0, h: 0 });
      setSelectedId(null);
      return;
    }
    if (e.target === svgRef.current || (e.target as HTMLElement).dataset?.bg)
      setSelectedId(null);
  };
  /** Box from drag start to a canvas point (absolute, never incremental). */
  const drawBoxFrom = (p: { x: number; y: number }, shiftKey: boolean) => {
    const d0 = draw.current!;
    let w = Math.abs(p.x - d0.startX);
    let h = Math.abs(p.y - d0.startY);
    if (shiftKey && tool !== "text") {
      const m = Math.max(w, h);
      w = m;
      h = m;
    }
    return {
      x: d0.startX + (p.x >= d0.startX ? w / 2 : -w / 2),
      y: d0.startY + (p.y >= d0.startY ? h / 2 : -h / 2),
      w,
      h,
    };
  };
  const applyResizeAt = (p: { x: number; y: number }) => {
    const rz = resize.current;
    if (!rz) return;
    const o = rz.orig;
    const { xs, ys } = snapTargets(rz.id);
    let gx: number | null = null,
      gy: number | null = null;
    let px = p.x,
      py = p.y;
    if (rz.sx !== 0)
      for (const t of xs)
        if (Math.abs(px - t) < SNAP) {
          px = t;
          gx = t;
        }
    if (rz.sy !== 0)
      for (const t of ys)
        if (Math.abs(py - t) < SNAP) {
          py = t;
          gy = t;
        }
    setGuides({ x: gx, y: gy });
    const anchorX = o.x - (rz.sx * o.w) / 2;
    const anchorY = o.y - (rz.sy * o.h) / 2;
    const w = rz.sx === 0 ? o.w : Math.max(8, Math.abs(px - anchorX));
    const h = rz.sy === 0 ? o.h : Math.max(8, Math.abs(py - anchorY));
    const dirX = rz.sx === 0 ? 0 : px >= anchorX ? 1 : -1;
    const dirY = rz.sy === 0 ? 0 : py >= anchorY ? 1 : -1;
    if (w !== o.w || h !== o.h) rz.moved = true;
    const box = {
      w: rp(w),
      h: rp(h),
      x: rz.sx === 0 ? o.x : rp(anchorX + (dirX * w) / 2),
      y: rz.sy === 0 ? o.y : rp(anchorY + (dirY * h) / 2),
    };
    setDesign((cur) =>
      (cur.boards ?? []).some((b) => b.id === rz.id)
        ? {
            ...cur,
            boards: (cur.boards ?? []).map((b) =>
              b.id === rz.id ? { ...b, ...box } : b,
            ),
          }
        : {
            ...cur,
            elements: cur.elements.map((el) =>
              el.id === rz.id ? { ...el, ...box } : el,
            ),
          },
    );
  };
  const applyDragAt = (p: { x: number; y: number }) => {
    const d = drag.current;
    if (!d) return;
    const box0 =
      boards.find((b) => b.id === d.id) ??
      design.elements.find((el) => el.id === d.id);
    if (!box0) return;
    // Absolute from drag start: skipped/coalesced moves can't accumulate error.
    const snapped = snapMove(
      d.id,
      box0,
      d.origX + (p.x - d.startX),
      d.origY + (p.y - d.startY),
    );
    setGuides({ x: snapped.gx, y: snapped.gy });
    const dx = rp(snapped.x) - d.origX,
      dy = rp(snapped.y) - d.origY;
    if (dx !== 0 || dy !== 0) d.moved = true;
    setDesign((cur) => {
      if ((cur.boards ?? []).some((b) => b.id === d.id)) {
        return {
          ...cur,
          boards: (cur.boards ?? []).map((b) =>
            b.id === d.id ? { ...b, x: d.origX + dx, y: d.origY + dy } : b,
          ),
          elements: cur.elements.map((el) => {
            const c = d.children?.find((x) => x.id === el.id);
            return c ? { ...el, x: c.x + dx, y: c.y + dy } : el;
          }),
        };
      }
      return {
        ...cur,
        elements: cur.elements.map((el) => {
          if (el.id === d.id)
            return { ...el, x: d.origX + dx, y: d.origY + dy };
          const c = d.children?.find((x) => x.id === el.id);
          return c ? { ...el, x: c.x + dx, y: c.y + dy } : el;
        }),
      };
    });
  };
  const appendPenPoints = (pts: { x: number; y: number }[]) => {
    const cur = draftPathRef.current;
    if (!cur) return;
    const next = [...cur];
    for (const p of pts) {
      const last = next[next.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 3 / zoom)
        next.push(p);
    }
    draftPathRef.current = next;
    setDraftPath(next);
  };
  /** Latest coalesced point of a pointer event (fast drags batch moves). */
  const lastPoint = (e: React.PointerEvent) => {
    const evs = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const last = evs[evs.length - 1];
    return last
      ? toCanvas({
          clientX: last.clientX,
          clientY: last.clientY,
        } as React.PointerEvent)
      : toCanvas(e);
  };

  const onCanvasMove = (e: React.PointerEvent) => {
    if (tool === "pen" && draftPathRef.current) {
      const evs = e.nativeEvent.getCoalescedEvents?.() ?? [];
      appendPenPoints(
        (evs.length ? evs : [e.nativeEvent]).map((ev) =>
          toCanvas({
            clientX: ev.clientX,
            clientY: ev.clientY,
          } as React.PointerEvent),
        ),
      );
      return;
    }
    if (draw.current) {
      if (e.pointerId !== draw.current.pointerId) return;
      setDrawPreview(drawBoxFrom(lastPoint(e), e.shiftKey));
      return;
    }
    if (resize.current) {
      if (e.pointerId !== resize.current.pointerId) return;
      applyResizeAt(lastPoint(e));
      return;
    }
    if (drag.current) {
      if (e.pointerId !== drag.current.pointerId) return;
      applyDragAt(lastPoint(e));
    }
  };
  const onCanvasUp = (e: React.PointerEvent) => {
    if (tool === "pen" && draftPathRef.current) {
      appendPenPoints([toCanvas(e)]);
      const path = draftPathRef.current;
      draftPathRef.current = null;
      setDraftPath(null);
      if (path.length > 1) {
        const cx = path.reduce((s, p) => s + p.x, 0) / path.length;
        const cy = path.reduce((s, p) => s + p.y, 0) / path.length;
        const xs = path.map((p) => p.x),
          ys = path.map((p) => p.y);
        const el: CanvasElement = {
          ...makeElement("path", {
            x: rp(cx),
            y: rp(cy),
            w: Math.max(8, rp(Math.max(...xs) - Math.min(...xs))),
            h: Math.max(8, rp(Math.max(...ys) - Math.min(...ys))),
            stroke: penColor,
            strokeWidth: penWidth,
            points: path.map((p) => ({
              x: rp(p.x - cx),
              y: rp(p.y - cy),
            })),
          }),
          boardId: boardAt(boards, cx, cy)?.id ?? null,
        };
        commit({ ...design, elements: [...design.elements, el] });
        setSelectedId(el.id);
      }
      return;
    }
    if (draw.current) {
      if (e.pointerId !== draw.current.pointerId) return;
      // Final box from the RELEASE point, not the last rendered preview:
      // fast drags may never render intermediate moves before pointerup.
      const p = toCanvas(e);
      const raw = {
        dx: p.x - draw.current.startX,
        dy: p.y - draw.current.startY,
      };
      const box = drawBoxFrom(p, e.shiftKey);
      draw.current = null;
      setDrawPreview(null);
      if (box.w < 4 && box.h < 4) {
        // simple click: Penpot-like default size at click point
        const size =
          tool === "board"
            ? { w: 360, h: 360 }
            : tool === "text"
              ? { w: 120, h: 90 }
              : { w: 120, h: armedShape === "ellipse" ? 84 : 120 };
        createFromDraw({ x: p.x, y: p.y, ...size }, { dx: size.w, dy: 0 });
      } else {
        createFromDraw(box, raw);
      }
      return;
    }
    // Finalize move/resize at the release position even if the last
    // pointermove was coalesced away.
    if (resize.current && e.pointerId === resize.current.pointerId)
      applyResizeAt(toCanvas(e));
    if (drag.current && e.pointerId === drag.current.pointerId)
      applyDragAt(toCanvas(e));
    setGuides({ x: null, y: null });
    const rz = resize.current;
    if (rz?.moved) {
      past.current.push(rz.before);
      future.current = [];
      forceHist((n) => n + 1);
    }
    resize.current = null;
    const d = drag.current;
    if (d?.moved) {
      past.current.push(d.before);
      future.current = [];
      forceHist((n) => n + 1);
      if (!boards.some((b) => b.id === d.id)) {
        setDesign((cur) => ({
          ...cur,
          elements: cur.elements.map((el) =>
            el.id === d.id
              ? {
                  ...el,
                  boardId: boardAt(cur.boards ?? [], el.x, el.y)?.id ?? null,
                }
              : el,
          ),
        }));
      }
    }
    drag.current = null;
  };
  const onCanvasCancel = () => {
    // Pointer cancelled (touch interrupted etc.): drop in-progress draw/pen,
    // keep move/resize where it stands and record history if it moved.
    draw.current = null;
    setDrawPreview(null);
    draftPathRef.current = null;
    setDraftPath(null);
    setGuides({ x: null, y: null });
    if (resize.current?.moved) {
      past.current.push(resize.current.before);
      future.current = [];
      forceHist((n) => n + 1);
    }
    resize.current = null;
    if (drag.current?.moved) {
      past.current.push(drag.current.before);
      future.current = [];
      forceHist((n) => n + 1);
    }
    drag.current = null;
  };

  const startDrag = (e: React.PointerEvent, el: CanvasElement) => {
    // Draw tool armed: pointerdown anywhere (incl. on an element) starts
    // drawing — never select/move/deselect.
    if (tool !== "select") {
      if (!spaceDown) {
        e.stopPropagation();
        onCanvasDown(e);
      }
      return;
    }
    if (spaceDown || el.locked) return;
    e.stopPropagation();
    if (e.shiftKey) {
      toggleSelect(el.id);
      return;
    }
    svgRef.current?.setPointerCapture?.(e.pointerId);
    const group =
      selectedIds.length > 1 && selectedIds.includes(el.id)
        ? design.elements
            .filter((x) => x.id !== el.id && selectedIds.includes(x.id))
            .map((x) => ({ id: x.id, x: x.x, y: x.y }))
        : undefined;
    if (!group) setSelectedId(el.id);
    else setSelectedIdState(el.id);
    const p = toCanvas(e);
    drag.current = {
      id: el.id,
      pointerId: e.pointerId,
      startX: p.x,
      startY: p.y,
      origX: el.x,
      origY: el.y,
      before: clone(design),
      moved: false,
      children: group,
    };
  };
  const startBoardDrag = (e: React.PointerEvent, b: Board) => {
    if (tool !== "select") {
      if (!spaceDown) {
        e.stopPropagation();
        onCanvasDown(e);
      }
      return;
    }
    if (spaceDown) return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture?.(e.pointerId);
    setSelectedId(b.id);
    const p = toCanvas(e);
    drag.current = {
      id: b.id,
      pointerId: e.pointerId,
      startX: p.x,
      startY: p.y,
      origX: b.x,
      origY: b.y,
      before: clone(design),
      moved: false,
      children: design.elements
        .filter((el) => el.boardId === b.id)
        .map((el) => ({ id: el.id, x: el.x, y: el.y })),
    };
  };

  const startResize = (e: React.PointerEvent, sx: number, sy: number) => {
    if (tool !== "select") {
      if (!spaceDown) {
        e.stopPropagation();
        onCanvasDown(e);
      }
      return;
    }
    if (!selBox) return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture?.(e.pointerId);
    resize.current = {
      id: selectedId!,
      pointerId: e.pointerId,
      sx,
      sy,
      orig: { x: selBox.x, y: selBox.y, w: selBox.w, h: selBox.h },
      before: clone(design),
      moved: false,
    };
  };

  const loadTemplate = (d: Design) => {
    const ld = fromLegacy(clone(d));
    commit(ld);
    setSelectedId(null);
    centerContent(ld);
  };
  const clearCanvas = () => {
    openDialog({
      title: "Clear canvas",
      message:
        "Clear the whole canvas? All boards and elements will be removed.",
      confirmLabel: "Clear",
      danger: true,
      onConfirm: () => {
        commit({
          elements: [],
          background: design.background,
          boards: [],
          canvasV2: true,
        });
        setSelectedId(null);
      },
    });
  };
  const remix = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    const shape = pick([
      "star",
      "heart",
      "hexagon",
      "diamond",
      "circle",
      "arrow",
    ] as ShapeType[]);
    const bgShape = pick(["circle", "roundedRect", "hexagon"] as ShapeType[]);
    const boardId = uid();
    const ld: LocalDesign = {
      background: CANVAS_BG,
      canvasV2: true,
      boards: [
        {
          id: boardId,
          name: "Board",
          x: 210,
          y: 210,
          w: 420,
          h: 420,
          fill: "transparent",
        },
      ],
      elements: [
        {
          ...makeElement(bgShape, {
            x: 210,
            y: 210,
            w: 378,
            h: 378,
            radius: 92,
            fill: pick(PRESETS.slice(1)),
          }),
          boardId,
        },
        {
          ...makeElement(shape, {
            x: 210,
            y: 210,
            w: 218,
            h: 218,
            fill: pick(["#ffffff", "#facc15", "#22d3ee", "#0a1931"]),
          }),
          boardId,
        },
      ],
    };
    commit(ld);
    centerContent(ld);
    setSelectedId(null);
  };

  /* ── AI assistant ──────────────────────────────────────────────────
     Sparkle button in the toolbar opens a small Penpot-style panel.
     Generate: prompt -> new board. Another: same prompt + a fresh
     creative direction -> variation board.
     Everything lands as normal editable elements; Ctrl+Z undoes it. */
  type AiEl = {
    type: ShapeType;
    name?: string;
    x: number;
    y: number;
    w: number;
    h: number;
    rotation?: number;
    opacity?: number;
    fill: string;
    stroke: string;
    strokeWidth?: number;
    radius?: number;
    text?: string;
    fontSize?: number;
  };
  /** Drop AI elements (100x100 coords) as a new 420x420 board. */
  const addAiBoard = (els: AiEl[], beside: Board | null, label: string) => {
    const SIZE = 420;
    const k = SIZE / 100;
    const wrap = canvasWrapRef.current;
    const viewCx = wrap ? (wrap.clientWidth / 2 - cam.x) / zoom : 210;
    const viewCy = wrap ? (wrap.clientHeight / 2 - cam.y) / zoom : 210;
    const rightEdge = boards.length
      ? Math.max(...boards.map((b) => b.x + b.w / 2))
      : null;
    const cx = beside
      ? Math.max(beside.x + beside.w / 2, rightEdge ?? 0) + 60 + SIZE / 2
      : rightEdge !== null
        ? rightEdge + 60 + SIZE / 2
        : Math.round(viewCx);
    const cy = beside ? beside.y : boards[0]?.y ?? Math.round(viewCy);
    const boardId = uid();
    const used = new Set(boards.map((b) => b.name));
    let name = label;
    for (let i = 2; used.has(name); i++) name = `${label} ${i}`;
    const board: Board = {
      id: boardId,
      name,
      x: Math.round(cx),
      y: Math.round(cy),
      w: SIZE,
      h: SIZE,
      fill: "transparent",
    };
    const elements: CanvasElement[] = els.map((e) => ({
      ...makeElement(e.type, {
        ...(e.name ? { name: e.name } : {}),
        x: Math.round(board.x + (e.x - 50) * k),
        y: Math.round(board.y + (e.y - 50) * k),
        w: Math.max(4, Math.round(e.w * k)),
        h: Math.max(4, Math.round(e.h * k)),
        rotation: e.rotation ?? 0,
        opacity: e.opacity ?? 1,
        fill: e.fill,
        stroke: e.stroke,
        strokeWidth: Math.max(0, Math.round((e.strokeWidth ?? 3) * k)),
        radius: Math.round((e.radius ?? 0) * k),
        ...(e.type === "text"
          ? {
              text: e.text ?? "N",
              fontSize: Math.round((e.fontSize ?? 52) * k),
            }
          : {}),
      }),
      boardId,
    }));
    commit({
      ...design,
      boards: [...boards, board],
      elements: [...design.elements, ...elements],
    });
    setSelectedId(boardId);
    setTool("select");
    flash("AI icon added as a new board — edit it freely, Ctrl+Z to undo");
  };

  const AI_DIRECTIONS = [
    "completely different composition and angle than the obvious one",
    "a clever visual metaphor or two ideas combined into one mark",
    "unexpected but harmonious color palette, one bold accent",
    "playful and characterful, with a face or personality if it fits",
    "premium and glossy, deep layered shading with a bright highlight",
    "dynamic tilted pose with motion lines or sparkles",
    "cute chibi proportions — big head/main shape, tiny details",
    "retro badge feel with a ring or banner element (only this time)",
  ];
  const runAi = async (mode: "generate" | "another") => {
    if (aiBusy) return;
    const basePrompt = aiPrompt.trim();
    let prompt = basePrompt;
    if (mode === "another") {
      // Same idea, fresh creative direction each click (never repeats
      // the previous direction twice in a row).
      let idx = Math.floor(Math.random() * AI_DIRECTIONS.length);
      if (idx === aiDirectionRef.current)
        idx = (idx + 1) % AI_DIRECTIONS.length;
      aiDirectionRef.current = idx;
      prompt = `${basePrompt}. Variation direction: ${AI_DIRECTIONS[idx]}. Make it clearly different from a plain literal version.`;
    }
    if (basePrompt.length < 2) {
      setAiError("Describe the icon first, e.g. “rocket badge, purple”.");
      return;
    }
    setAiBusy(mode);
    setAiError("");
    try {
      const res = await fetch("/api/ai/icon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "generate",
          prompt,
          style: aiStyle,
          ...(aiModel !== "auto" ? { model: aiModel } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        elements?: AiEl[];
        error?: string;
        code?: string;
      };
      if (!res.ok || !data.elements?.length) {
        setAiError(
          data.code === "AI_NOT_CONFIGURED"
            ? "AI is not configured yet — add a free GEMINI_API_KEY from aistudio.google.com to .env.local (and Vercel env) to enable it."
            : (data.error ?? "AI request failed. Please try again."),
        );
        return;
      }
      addAiBoard(
        data.elements,
        null,
        mode === "another" ? "AI Variation" : "AI Icon",
      );
      // Panel stays open so 🎲 Another can spin a fresh variation of
      // the same idea without retyping the prompt.
    } catch {
      setAiError("AI request failed. Check your connection and try again.");
    } finally {
      setAiBusy("");
    }
  };

  /** Icon design for export/preview: imported reference images excluded unless toggled on. */
  const exportDesign = (): Design => {
    const d = normalize(design, selectedBoard?.id);
    return includeImages
      ? d
      : { ...d, elements: d.elements.filter((e) => e.type !== "image") };
  };
  /** Publish design: server only accepts shape elements, images always excluded. */
  const publishDesign = (): Design => {
    const d = normalize(design, selectedBoard?.id);
    return { ...d, elements: d.elements.filter((e) => e.type !== "image") };
  };

  /* ── Image import (reference tracing, Penpot-style) ──────────────────
     Toolbar image button, drag & drop onto canvas, or Ctrl+V paste.
     Raster images are downscaled to max 1024px so localStorage saves
     stay viable; SVG is embedded as a data-URL image (no raw injection). */
  const readImageFile = (
    file: File,
  ): Promise<{ src: string; w: number; h: number } | null> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve(null);
      reader.onload = () => {
        const dataUrl = String(reader.result ?? "");
        const img = new Image();
        img.onerror = () => resolve(null);
        img.onload = () => {
          const nw = img.naturalWidth || 512,
            nh = img.naturalHeight || 512;
          const isSvg =
            file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
          const maxDim = 1024;
          if (isSvg || Math.max(nw, nh) <= maxDim) {
            resolve({ src: dataUrl, w: nw, h: nh });
            return;
          }
          const k = maxDim / Math.max(nw, nh);
          const c = document.createElement("canvas");
          c.width = Math.round(nw * k);
          c.height = Math.round(nh * k);
          c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
          const keepAlpha = /png|webp|gif/i.test(file.type);
          resolve({
            src: c.toDataURL(keepAlpha ? "image/png" : "image/jpeg", 0.92),
            w: nw,
            h: nh,
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });

  const importImages = async (files: File[], at?: { x: number; y: number }) => {
    const imgs = files.filter(
      (f) =>
        f.type.startsWith("image/") ||
        /\.(png|jpe?g|svg|webp|gif)$/i.test(f.name),
    );
    if (!imgs.length) {
      flash("Only image files (PNG, JPG, SVG, WebP, GIF) can be imported");
      return;
    }
    const wrap = canvasWrapRef.current;
    const viewCx = wrap ? (wrap.clientWidth / 2 - cam.x) / zoom : 210;
    const viewCy = wrap ? (wrap.clientHeight / 2 - cam.y) / zoom : 210;
    const center = at ?? { x: viewCx, y: viewCy };
    const parent = boardAt(boards, center.x, center.y);
    const fitW = parent ? parent.w * 0.9 : 420,
      fitH = parent ? parent.h * 0.9 : 420;
    const added: CanvasElement[] = [];
    for (let i = 0; i < imgs.length; i++) {
      const file = imgs[i];
      if (file.size > 12 * 1024 * 1024) {
        flash(`"${file.name}" is too large (max 12 MB)`);
        continue;
      }
      const got = await readImageFile(file);
      if (!got) {
        flash(`Could not import "${file.name}"`);
        continue;
      }
      const k = Math.min(fitW / got.w, fitH / got.h, 1);
      const el: CanvasElement = {
        ...makeElement("image", {
          name: file.name.replace(/\.[^.]+$/, "") || "Image",
          x: Math.round(center.x + i * 24),
          y: Math.round(center.y + i * 24),
          w: Math.max(16, Math.round(got.w * k)),
          h: Math.max(16, Math.round(got.h * k)),
          fill: "none",
          stroke: "none",
          radius: 0,
          src: got.src,
        }),
        boardId: parent?.id ?? null,
      };
      added.push(el);
    }
    if (!added.length) return;
    commit({ ...design, elements: [...design.elements, ...added] });
    setSelectedId(added[added.length - 1].id);
    setTool("select");
    flash(
      added.length === 1
        ? "Image imported — lower its opacity and lock it to trace over it"
        : `${added.length} images imported`,
    );
  };

  // Paste image from clipboard (Penpot-like), unless typing in a field.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        t.tagName === "INPUT" ||
        t.tagName === "TEXTAREA" ||
        t.tagName === "SELECT"
      )
        return;
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith("image/"),
      );
      if (files.length) {
        e.preventDefault();
        void importImages(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  const exportSvg = () =>
    download(
      new Blob([normalizedToSvg(exportDesign())], { type: "image/svg+xml" }),
      `${toFileName(iconName)}.svg`,
    );
  const exportPng = () => {
    const img = new Image();
    const url = URL.createObjectURL(
      new Blob([normalizedToSvg(exportDesign())], { type: "image/svg+xml" }),
    );
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      c.getContext("2d")!.drawImage(img, 0, 0, 512, 512);
      URL.revokeObjectURL(url);
      c.toBlob(
        (b) => b && download(b, `${toFileName(iconName)}.png`),
        "image/png",
      );
    };
    img.src = url;
  };

  const persist = (list: SavedDesign[]) => {
    setSaved(list);
    if (JSON.stringify(list).length > 4_500_000)
      flash(
        "Saved designs are getting large (imported images) — browser storage may fill up",
      );
    writeDesigns(list);
  };
  const saveDesign = () => {
    const entry: SavedDesign = {
      id: uid(),
      name: iconName.trim() || "my-icon",
      updatedAt: Date.now(),
      design: clone(design),
    };
    persist([entry, ...saved]);
    flash("Design saved in this browser");
  };

  const previewSvg = useMemo(
    () => normalizedToSvg(exportDesign(), 96),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- exportDesign reads design/selectedBoard/includeImages
    [design, selectedBoard?.id, includeImages],
  );
  const checker =
    "bg-[repeating-conic-gradient(#e4e4e7_0%_25%,#fafafa_0%_50%)] bg-[length:10px_10px]";

  // Figma-style scrub: drag horizontally on a numeric value to change it.
  // Pointer capture + window listeners keep scrubbing across the whole page
  // while the ↔ cursor stays visible (no pointer lock: it hides the cursor).
  // Click without dragging still focuses the input for typing.
  const scrub =
    (value: number, min: number, max: number, onChange: (v: number) => void) =>
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      const target = e.currentTarget as HTMLElement;
      const input =
        (target.tagName === "INPUT" ? target : target.querySelector("input")) ??
        target.parentElement?.querySelector("input");
      const startVal = value;
      let lastX = e.clientX;
      let acc = 0; // total horizontal travel, accumulated (pointer-lock safe)
      let moved = false;
      let finished = false;
      let cancelled = false;
      e.preventDefault();
      target.setPointerCapture?.(e.pointerId);

      const cleanup = () => {
        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", onUp, true);
        window.removeEventListener("pointercancel", onUp, true);
        window.removeEventListener("keydown", onKey, true);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        target.style.outline = "";
        target.style.color = "";
      };
      const finish = () => {
        if (finished) return;
        finished = true;
        cleanup();
        if (!moved) {
          // Plain click: focus the input so the user can type an exact value.
          (input as HTMLInputElement | null)?.focus();
          (input as HTMLInputElement | null)?.select?.();
          return;
        }
        if (cancelled) {
          onChange(startVal); // Esc: back to the starting value
          txBefore.current = null;
          return;
        }
        if (txBefore.current) {
          past.current.push(txBefore.current);
          future.current = [];
          forceHist((n) => n + 1);
          txBefore.current = null;
        }
      };
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === "Escape" && moved) {
          cancelled = true;
          finish();
        }
      };
      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - lastX;
        lastX = ev.clientX;
        if (!moved && Math.abs(acc + dx) < 3) {
          acc += dx;
          return;
        }
        if (!moved) {
          moved = true;
          beginTx();
          (document.activeElement as HTMLElement | null)?.blur?.();
          document.body.style.cursor = "ew-resize";
          document.body.style.userSelect = "none";
          target.style.outline = "1px solid rgba(0,217,192,0.8)";
          target.style.color = "#00d9c0";
        }
        ev.preventDefault();
        acc += dx * (ev.shiftKey ? 10 : 1); // Figma: Shift scrubs 10x faster
        onChange(Math.min(max, Math.max(min, Math.round(startVal + acc))));
      };
      const onUp = () => finish();
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerup", onUp, true);
      window.addEventListener("pointercancel", onUp, true);
      window.addEventListener("keydown", onKey, true);
    };

  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (v: number) => void,
    suffix = "",
  ) => (
    <div className="text-xs font-medium text-slate-400">
      <span className="mb-1 flex items-center justify-between gap-2">
        <span>{label}</span>
        <span className="flex items-center gap-1">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={Math.round(value * 100) / 100}
            aria-label={`${label} value`}
            onFocus={beginTx}
            onBlur={endTx}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (!Number.isNaN(v)) onChange(Math.min(max, Math.max(min, v)));
            }}
            className="w-16 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-right text-xs text-slate-100 outline-none focus:border-teal-300/70"
          />
          {suffix && <span className="text-slate-500">{suffix}</span>}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onPointerDown={beginTx}
        onFocus={beginTx}
        onPointerUp={endTx}
        onBlur={endTx}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-teal-300"
      />
    </div>
  );

  const numField = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (v: number) => void,
  ) => (
    <label className="flex items-center gap-2 rounded-md bg-[#212325] px-2.5 py-2">
      <span
        className="w-3 cursor-ew-resize touch-none text-[11px] font-bold uppercase text-slate-500 hover:text-slate-300"
        title="Drag to adjust"
        onPointerDown={scrub(value, min, max, onChange)}
      >
        {label}
      </span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={Math.round(value * 100) / 100}
        aria-label={label}
        onFocus={beginTx}
        onBlur={endTx}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (!Number.isNaN(v)) onChange(Math.min(max, Math.max(min, v)));
        }}
        className="w-full min-w-0 bg-transparent text-sm tabular-nums text-slate-100 outline-none"
      />
    </label>
  );

  const colorRow = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    allowNone: boolean,
    percent?: number,
    onPercent?: (v: number) => void,
  ) => (
    <div className="flex items-center gap-2 rounded-md bg-[#212325] px-2.5 py-2">
      <ColorPickerButton
        value={value}
        label={label}
        onChange={onChange}
        beginTx={beginTx}
        endTx={endTx}
      />
      <HexInput
        ariaLabel={`${label} hex`}
        value={value}
        placeholder={allowNone ? "NONE" : "HEX"}
        onApply={onChange}
        beginTx={beginTx}
        endTx={endTx}
        className="w-full min-w-0 bg-transparent font-mono text-[13px] uppercase tracking-wide text-slate-100 outline-none placeholder:text-slate-500"
      />
      {percent !== undefined && (
        <span
          className="flex shrink-0 cursor-ew-resize touch-none items-center gap-1 border-l border-white/10 pl-2 text-[11px] text-slate-500"
          title="Drag to adjust opacity"
          onPointerDown={scrub(Math.round(percent), 0, 100, (v) =>
            onPercent?.(v),
          )}
        >
          %
          <input
            type="number"
            min={0}
            max={100}
            step={5}
            value={Math.round(percent)}
            aria-label={`${label} opacity percent`}
            onFocus={beginTx}
            onBlur={endTx}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (!Number.isNaN(v)) onPercent?.(Math.min(100, Math.max(0, v)));
            }}
            className="w-10 bg-transparent text-right text-[13px] tabular-nums text-slate-100 outline-none"
          />
        </span>
      )}
      {allowNone && (
        <button
          onClick={() => {
            beginTx();
            onChange("none");
            setTimeout(endTx, 0);
          }}
          title="No color"
          aria-label={`No ${label.toLowerCase()}`}
          className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] ${value === "none" ? "bg-[#2d3434] text-[#00d9c0]" : "text-slate-400 hover:text-white"}`}
        >
          None
        </button>
      )}
    </div>
  );

  const btn =
    "rounded-md border border-white/5 bg-[#212325] px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40";

  const toolBtn = (active: boolean) =>
    `group relative grid h-10 w-10 shrink-0 place-items-center rounded-lg transition ${
      active
        ? "bg-[#2d3434] text-[#00d9c0]"
        : "text-slate-300 hover:bg-white/5 hover:text-white"
    }`;
  const tip =
    "pointer-events-none absolute top-full left-1/2 z-30 mt-2 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-[#0b1220] px-2 py-1 text-[11px] font-medium text-slate-200 shadow-xl group-hover:block";
  const shapeShortcut: Partial<Record<ShapeType, string>> = {
    rect: "R",
    circle: "O",
    text: "T",
    line: "L",
    star: "S",
    heart: "H",
  };

  const lastShapeMeta = SHAPES.find((x) => x.type === lastShape) ?? SHAPES[2];
  // Penpot ruler: document px, 0 at the canvas top-left corner (start of
  // both rulers), numbers every 50, no negatives, no gap before 0.
  const rulerNums = Array.from({ length: 161 }, (_, i) => (i - 80) * 50);

  const segTab = (active: boolean) =>
    `flex-1 rounded-md px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider transition ${
      active ? "bg-[#2d3434] text-[#00d9c0]" : "text-slate-400 hover:text-white"
    }`;
  const toggleSec = (id: string) =>
    setOpenSec((cur) => ({ ...cur, [id]: !(cur[id] ?? true) }));
  const chevron = (open: boolean) => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 ${open ? "" : "-rotate-90"}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
  /** Penpot dropdown section: chevron header, animated collapse, hairline divider. */
  const section = (
    id: string,
    title: string,
    content: React.ReactNode,
    pad = true,
  ) => {
    const open = openSec[id] ?? true;
    return (
      <section
        className={`border-t border-white/5 ${pad ? "px-4 py-3.5" : ""}`}
      >
        <button
          type="button"
          onClick={() => toggleSec(id)}
          aria-expanded={open}
          className="flex w-full cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400 transition hover:bg-white/5 hover:text-slate-100"
        >
          {chevron(open)}
          <span className="flex-1">{title}</span>
          <span
            aria-hidden="true"
            className="text-sm font-normal normal-case text-slate-500"
          >
            +
          </span>
        </button>
        <div
          className="grid transition-all duration-200 ease-out"
          style={{
            gridTemplateRows: open ? "1fr" : "0fr",
            opacity: open ? 1 : 0,
          }}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="pt-3">{content}</div>
          </div>
        </div>
      </section>
    );
  };
  /** Penpot dropdown header for in-panel groups (left tabs, preview). */
  const secHeader = (id: string, title: string) => (
    <button
      type="button"
      onClick={() => toggleSec(id)}
      aria-expanded={openSec[id] ?? true}
      className="flex w-full cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400 transition hover:bg-white/5 hover:text-slate-100"
    >
      {chevron(openSec[id] ?? true)}
      <span className="flex-1">{title}</span>
      <span
        aria-hidden="true"
        className="text-sm font-normal normal-case text-slate-500"
      >
        +
      </span>
    </button>
  );
  const collapse = (id: string, content: React.ReactNode) => (
    <div
      className="grid transition-all duration-200 ease-out"
      style={{
        gridTemplateRows: (openSec[id] ?? true) ? "1fr" : "0fr",
        opacity: (openSec[id] ?? true) ? 1 : 0,
      }}
    >
      <div className="min-h-0 overflow-hidden">{content}</div>
    </div>
  );
  const rulerX = (n: number) => cam.x + n * zoom;
  const rulerY = (n: number) => cam.y + n * zoom;

  const renderElement = (el: CanvasElement) => (
    <g
      key={el.id}
      transform={`translate(${el.x} ${el.y}) rotate(${el.rotation})`}
      opacity={el.opacity}
      onPointerDown={(e) => startDrag(e, el)}
      onDoubleClick={() => {
        if (el.type !== "text") return;
        setSelectedId(el.id);
        setEditingTextId(el.id);
      }}
      className={
        tool !== "select" ? "cursor-crosshair" : !el.locked ? "cursor-move" : ""
      }
      style={{
        ...(elementFilter(el) ? { filter: elementFilter(el) } : {}),
        ...(el.locked ? { pointerEvents: "none" as const } : {}),
      }}
      dangerouslySetInnerHTML={{
        __html: editingTextId === el.id ? "" : canvasElementInnerSvg(el),
      }}
    />
  );
  const layerMatches = (name: string) =>
    !layerQuery || name.toLowerCase().includes(layerQuery.toLowerCase());
  const elementLayerRow = (el: CanvasElement, indent: boolean) => (
    <li
      key={el.id}
      className={`group mx-2 flex items-center gap-1 rounded-lg py-1.5 pr-2 text-[13px] ${indent ? "pl-9" : "pl-2"} ${selectedIds.includes(el.id) ? "bg-[#2d3434] text-[#00d9c0]" : "text-slate-300 hover:bg-white/5"}`}
    >
      <button
        className="min-w-0 flex-1 truncate text-left"
        onClick={(e) =>
          e.shiftKey ? toggleSelect(el.id) : setSelectedId(el.id)
        }
        onDoubleClick={() => renameLayer(el.id, el.name)}
        title="Double-click to rename"
      >
        <span
          className="mr-2 inline-block w-4 text-center align-middle text-xs text-slate-500"
          aria-hidden="true"
        >
          {el.type === "image"
            ? "🖼"
            : (SHAPES.find((x) => x.type === el.type)?.glyph ?? "✎")}
        </span>
        {el.type === "text" ? `Text \u201c${el.text ?? ""}\u201d` : el.name}
      </button>
      <span
        className={`flex shrink-0 ${el.id === selectedId || el.locked ? "" : "opacity-0 group-hover:opacity-100"}`}
      >
        <button
          title={el.locked ? "Unlock" : "Lock (trace over it)"}
          aria-label={el.locked ? "Unlock layer" : "Lock layer"}
          className={`px-1.5 py-0.5 text-xs hover:text-white ${el.locked ? "text-[#00d9c0]" : "text-slate-400"}`}
          onClick={() => updateEl(el.id, { locked: !el.locked }, true)}
        >
          <LockIcon locked={!!el.locked} />
        </button>
        <button
          title={el.hidden ? "Show" : "Hide"}
          aria-label={el.hidden ? "Show layer" : "Hide layer"}
          className="px-1.5 py-0.5 text-xs text-slate-400 hover:text-white"
          onClick={() => updateEl(el.id, { hidden: !el.hidden }, true)}
        >
          <EyeIcon hidden={!!el.hidden} />
        </button>
        <button
          title="Delete layer"
          aria-label="Delete layer"
          className="px-1.5 py-0.5 text-xs text-slate-400 hover:text-rose-300"
          onClick={() => deleteElement(el.id)}
        >
          ✕
        </button>
      </span>
    </li>
  );

  return (
    <div className="w-full">
      {notice && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-teal-300/40 bg-[#18181a] px-4 py-2.5 text-sm font-medium text-teal-200 shadow-2xl">
          {notice}
        </div>
      )}

      {/* ── Editor shell (Penpot workspace style) ─────────────────── */}
      <div className="relative flex min-h-dvh flex-col overflow-hidden bg-[#18181a] text-slate-200 lg:h-dvh lg:flex-row">
        {/* LEFT: file + pages + layers/templates/saved */}
        <aside className="order-2 flex w-full shrink-0 flex-col bg-[#18181a] lg:order-1 lg:w-66 lg:overflow-y-auto">
          <div className="px-4 pb-3 pt-4">
            <div className="flex items-start gap-2.5">
              <Link
                href="/"
                title="Back to NIconHub home"
                className="mt-0.5 shrink-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icon.svg"
                  alt="NIconHub home"
                  width={26}
                  height={26}
                  className="h-6.5 w-6.5"
                />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  href="/"
                  className="block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 transition hover:text-slate-300"
                >
                  N<span className="text-[#d971e7]">Icon</span>Hub
                </Link>
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#00d9c0]"
                    aria-hidden="true"
                  />
                  <input
                    value={iconName}
                    onChange={(e) => setIconName(e.target.value)}
                    aria-label="Design name"
                    title="Design name"
                    className="w-full min-w-0 rounded bg-transparent px-0.5 py-0.5 text-[15px] font-bold text-white outline-none transition hover:bg-white/5 focus:bg-white/5"
                  />
                </div>
              </div>
              <div className="relative shrink-0">
                <button
                  onClick={() => setFileMenu((o) => !o)}
                  title="File menu"
                  aria-label="File menu"
                  aria-haspopup="menu"
                  aria-expanded={fileMenu}
                  className="rounded-md px-1.5 py-1 text-lg leading-none text-slate-400 transition hover:bg-white/5 hover:text-white"
                >
                  ⋮
                </button>
                {fileMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-50 mt-1 w-52 overflow-hidden rounded-lg border border-white/10 bg-[#101012] py-1.5 shadow-2xl shadow-black/70"
                  >
                    {[
                      {
                        label: "Rename",
                        fn: () =>
                          openDialog(
                            {
                              title: "Rename design",
                              inputLabel: "Design name",
                              confirmLabel: "Rename",
                              onConfirm: (n) => {
                                if (n.trim()) setIconName(n.trim());
                              },
                            },
                            iconName,
                          ),
                      },
                      { label: "Save design", fn: saveDesign },
                      { label: "Export SVG", fn: exportSvg },
                      { label: "Export PNG", fn: exportPng },
                      {
                        label: "Publish to Community",
                        fn: () => setShowPublish(true),
                      },
                      { label: "Remix", fn: remix },
                      { label: "Clear canvas", fn: clearCanvas },
                      {
                        label: "Back to NIconHub home",
                        fn: () => router.push("/"),
                      },
                    ].map((item) => (
                      <button
                        key={item.label}
                        role="menuitem"
                        onClick={() => {
                          setFileMenu(false);
                          item.fn();
                        }}
                        className="flex w-full px-3.5 py-2 text-left text-sm text-slate-200 transition hover:bg-white/5"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div
              className="mt-4 flex rounded-lg bg-black/60 p-1"
              role="tablist"
              aria-label="Left panel"
            >
              <button
                role="tab"
                aria-selected={leftTab === "layers"}
                className={segTab(leftTab === "layers")}
                onClick={() => setLeftTab("layers")}
              >
                Layers
              </button>
              <button
                role="tab"
                aria-selected={leftTab === "templates"}
                className={segTab(leftTab === "templates")}
                onClick={() => setLeftTab("templates")}
              >
                Templates
              </button>
              <button
                role="tab"
                aria-selected={leftTab === "saved"}
                className={segTab(leftTab === "saved")}
                onClick={() => setLeftTab("saved")}
              >
                Saved
              </button>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <button
                type="button"
                onClick={() => toggleSec("pages")}
                aria-expanded={openSec.pages ?? true}
                className="flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 transition hover:bg-white/5 hover:text-slate-100"
              >
                {chevron(openSec.pages ?? true)} Pages
              </button>
              <button
                onClick={clearCanvas}
                title="New page (clear canvas)"
                aria-label="New page"
                className="rounded px-1.5 text-base leading-none text-slate-400 transition hover:bg-white/5 hover:text-white"
              >
                +
              </button>
            </div>
            <div
              className="grid transition-all duration-200 ease-out"
              style={{
                gridTemplateRows: (openSec.pages ?? true) ? "1fr" : "0fr",
                opacity: (openSec.pages ?? true) ? 1 : 0,
              }}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="mt-1.5 flex items-center gap-2 rounded-lg bg-[#2d3434] px-3 py-1.75 text-[13px] text-[#00d9c0]">
                  <span aria-hidden="true" className="text-xs">
                    ▣
                  </span>
                  <span className="truncate">Page 1</span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-white/5 px-4 py-3">
            {leftTab === "layers" && (
              <>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => toggleSec("page1")}
                    aria-expanded={openSec.page1 ?? true}
                    className="flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 transition hover:bg-white/5 hover:text-slate-100"
                  >
                    {chevron(openSec.page1 ?? true)} Page 1
                  </button>
                  <button
                    onClick={() => setLayerSearchOpen((o) => !o)}
                    title="Search layers"
                    aria-label="Search layers"
                    aria-expanded={layerSearchOpen}
                    className="text-sm normal-case text-slate-500 transition hover:text-white"
                  >
                    ⌕
                  </button>
                </div>
                <div
                  className="grid transition-all duration-200 ease-out"
                  style={{
                    gridTemplateRows: (openSec.page1 ?? true) ? "1fr" : "0fr",
                    opacity: (openSec.page1 ?? true) ? 1 : 0,
                  }}
                >
                  <div className="min-h-0 overflow-hidden">
                    {layerSearchOpen && (
                      <input
                        autoFocus
                        value={layerQuery}
                        onChange={(e) => setLayerQuery(e.target.value)}
                        placeholder="Search layers"
                        aria-label="Search layers"
                        className="mt-2 w-full rounded-md bg-[#212325] px-2.5 py-1.5 text-xs text-slate-100 outline-none placeholder:text-slate-500 focus:ring-1 focus:ring-teal-300/50"
                      />
                    )}
                    {boards.length === 0 && design.elements.length === 0 ? (
                      <p className="mt-3 text-[13px] text-slate-500">
                        No elements yet.
                      </p>
                    ) : (
                      <ul className="mt-2">
                        {[...boards].reverse().map((b) => {
                          const children = [...design.elements]
                            .reverse()
                            .filter((el) => el.boardId === b.id);
                          const collapsed = collapsedBoards.includes(b.id);
                          const visibleChildren = children.filter(
                            (el) =>
                              layerMatches(el.name) ||
                              layerMatches(el.text ?? ""),
                          );
                          if (
                            layerQuery &&
                            !layerMatches(b.name) &&
                            visibleChildren.length === 0
                          )
                            return null;
                          return (
                            <li key={b.id}>
                              <div
                                className={`group mx-2 flex items-center gap-1 rounded-lg px-2 py-1.5 text-[13px] ${b.id === selectedId ? "bg-[#2d3434] text-[#00d9c0]" : "text-slate-300 hover:bg-white/5"}`}
                              >
                                <button
                                  title={collapsed ? "Expand" : "Collapse"}
                                  aria-label={
                                    collapsed
                                      ? "Expand board"
                                      : "Collapse board"
                                  }
                                  aria-expanded={!collapsed}
                                  className="grid w-4 shrink-0 cursor-pointer place-items-center text-slate-500 transition hover:text-white"
                                  onClick={() =>
                                    setCollapsedBoards((cur) =>
                                      collapsed
                                        ? cur.filter((id) => id !== b.id)
                                        : [...cur, b.id],
                                    )
                                  }
                                >
                                  {chevron(!collapsed)}
                                </button>
                                <button
                                  className="min-w-0 flex-1 truncate text-left"
                                  onClick={() => setSelectedId(b.id)}
                                  onDoubleClick={() =>
                                    renameLayer(b.id, b.name)
                                  }
                                  title="Double-click to rename"
                                >
                                  <span
                                    className="mr-2 inline-block w-4 text-center align-middle text-xs text-slate-500"
                                    aria-hidden="true"
                                  >
                                    ▣
                                  </span>
                                  {b.name}
                                </button>
                                <span
                                  className={`flex shrink-0 ${b.id === selectedId ? "" : "opacity-0 group-hover:opacity-100"}`}
                                >
                                  <button
                                    title={b.hidden ? "Show" : "Hide"}
                                    aria-label={
                                      b.hidden ? "Show board" : "Hide board"
                                    }
                                    className="px-1.5 py-0.5 text-xs text-slate-400 hover:text-white"
                                    onClick={() =>
                                      updateBoard(
                                        b.id,
                                        { hidden: !b.hidden },
                                        true,
                                      )
                                    }
                                  >
                                    <EyeIcon hidden={!!b.hidden} />
                                  </button>
                                  <button
                                    title="Delete board"
                                    aria-label="Delete board"
                                    className="px-1.5 py-0.5 text-xs text-slate-400 hover:text-rose-300"
                                    onClick={() => deleteBoard(b.id)}
                                  >
                                    ✕
                                  </button>
                                </span>
                              </div>
                              <div
                                className="grid transition-all duration-200 ease-out"
                                style={{
                                  gridTemplateRows: collapsed ? "0fr" : "1fr",
                                  opacity: collapsed ? 0 : 1,
                                }}
                              >
                                <div className="min-h-0 overflow-hidden">
                                  <ul>
                                    {visibleChildren.map((el) =>
                                      elementLayerRow(el, true),
                                    )}
                                  </ul>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                        {[...design.elements]
                          .reverse()
                          .filter(
                            (el) =>
                              !el.boardId &&
                              (layerMatches(el.name) ||
                                layerMatches(el.text ?? "")),
                          )
                          .map((el) => elementLayerRow(el, false))}
                      </ul>
                    )}
                  </div>
                </div>
              </>
            )}

            {leftTab === "templates" && (
              <>
                {secHeader("templates", "Templates")}
                {collapse(
                  "templates",
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => loadTemplate(t.design)}
                        title={t.label}
                        className="group rounded-lg bg-[#212325] p-1.5 transition hover:ring-1 hover:ring-teal-300/60"
                      >
                        <span
                          className={`block aspect-square w-full overflow-hidden rounded ${checker}`}
                          dangerouslySetInnerHTML={{
                            __html: designToSvg(t.design, 64),
                          }}
                        />
                        <span className="mt-1 block truncate text-[10px] font-medium text-slate-400 group-hover:text-white">
                          {t.label}
                        </span>
                      </button>
                    ))}
                  </div>,
                )}
                <div className="mt-5">{secHeader("colors", "Colors")}</div>
                {collapse(
                  "colors",
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {PRESETS.map((c) => (
                      <button
                        key={c}
                        title={c}
                        aria-label={`Color ${c}`}
                        onClick={() => {
                          if (selected)
                            updateEl(selected.id, { fill: c }, true);
                          else setPenColor(c);
                        }}
                        className="h-6 w-6 rounded-full border border-white/25 transition hover:ring-1 hover:ring-teal-300"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>,
                )}
                <div className="mt-5">
                  {secHeader("typographies", "Typographies")}
                </div>
                {collapse(
                  "typographies",
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    There are no typography styles in your library yet
                  </p>,
                )}
              </>
            )}

            {leftTab === "saved" && (
              <>
                {secHeader("saved", "Saved designs")}
                {collapse(
                  "saved",
                  <>
                    <button
                      className={`${btn} mt-3 w-full`}
                      onClick={saveDesign}
                    >
                      💾 Save design (this browser)
                    </button>
                    {saved.length === 0 ? (
                      <p className="mt-3 text-[13px] text-slate-500">
                        Nothing saved yet.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-1.5">
                        {saved.map((s) => (
                          <li
                            key={s.id}
                            className="flex items-center gap-2 rounded-md bg-[#212325] px-2.5 py-2 text-sm text-slate-300"
                          >
                            <span
                              className={`block h-8 w-8 shrink-0 overflow-hidden rounded ${checker}`}
                              dangerouslySetInnerHTML={{
                                __html: designToSvg(
                                  normalize(toLocal(s.design)),
                                  32,
                                ),
                              }}
                            />
                            <span className="min-w-0 flex-1 truncate">
                              {s.name}
                              <span className="block text-[10px] text-slate-500">
                                {new Date(s.updatedAt).toLocaleDateString()}
                              </span>
                            </span>
                            <button
                              className="text-xs font-medium text-[#00d9c0] hover:text-teal-200"
                              onClick={() => {
                                const ld = toLocal(s.design);
                                commit(ld);
                                setIconName(s.name);
                                setSelectedId(null);
                                centerContent(ld);
                              }}
                            >
                              Load
                            </button>
                            <button
                              className="px-1.5 py-1 text-slate-400 hover:text-rose-300"
                              title="Delete saved design"
                              aria-label="Delete saved design"
                              onClick={() =>
                                persist(saved.filter((x) => x.id !== s.id))
                              }
                            >
                              ✕
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>,
                )}
              </>
            )}
          </div>
        </aside>

        {/* CENTER: rulers + blank canvas (no top bar, like Penpot) */}
        <main className="relative order-1 flex min-w-0 flex-1 flex-col bg-[#18181a] lg:order-2">
          {/* top ruler (Penpot: dark, numbers every 50 canvas px) */}
          <div className="flex shrink-0">
            <div
              aria-hidden="true"
              className="hidden h-6 w-6 shrink-0 bg-[#18181a] sm:block"
            />
            <div
              aria-hidden="true"
              className="relative hidden h-6 flex-1 select-none overflow-hidden bg-[#18181a] text-[9px] text-slate-500 sm:block"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(148,163,184,0.45) 0 1px, transparent 1px 10px)",
                backgroundSize: `${10 * zoom}px 5px`,
                backgroundRepeat: "repeat-x",
                backgroundPosition: `${cam.x}px 100%`,
              }}
            >
              {selBox && !(selBox as IconElement).hidden && (
                <>
                  <span
                    className="absolute top-0 h-full bg-[#134f49]"
                    style={{
                      left: rulerX(selBox.x - selBox.w / 2),
                      width: `${selBox.w * zoom}px`,
                    }}
                  />
                  <span
                    className="absolute top-1.25 -translate-x-1/2 bg-[#134f49] px-0.5 font-semibold text-[#00d9c0]"
                    style={{ left: rulerX(selBox.x - selBox.w / 2) }}
                  >
                    {Math.round(selBox.x - selBox.w / 2)}
                  </span>
                  <span
                    className="absolute top-1.25 -translate-x-1/2 bg-[#134f49] px-0.5 font-semibold text-[#00d9c0]"
                    style={{ left: rulerX(selBox.x + selBox.w / 2) }}
                  >
                    {Math.round(selBox.x + selBox.w / 2)}
                  </span>
                </>
              )}
              {rulerNums.map((n) => (
                <span
                  key={n}
                  className={`absolute top-1.25 ${n === 0 ? "pl-0.5" : "-translate-x-1/2"}`}
                  style={{ left: rulerX(n) }}
                >
                  {n}
                </span>
              ))}
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1">
            {/* left ruler */}
            <div
              aria-hidden="true"
              className="relative hidden w-6 shrink-0 select-none overflow-hidden bg-[#18181a] text-[9px] text-slate-500 sm:block"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(0deg, rgba(148,163,184,0.45) 0 1px, transparent 1px 10px)",
                backgroundSize: `5px ${10 * zoom}px`,
                backgroundRepeat: "repeat-y",
                backgroundPosition: `100% ${cam.y}px`,
              }}
            >
              {selBox && !(selBox as IconElement).hidden && (
                <>
                  <span
                    className="absolute left-0 w-full bg-[#134f49]"
                    style={{
                      top: rulerY(selBox.y - selBox.h / 2),
                      height: `${selBox.h * zoom}px`,
                    }}
                  />
                  <span
                    className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#134f49] px-0.5 font-semibold text-[#00d9c0] [writing-mode:vertical-rl]"
                    style={{ top: rulerY(selBox.y - selBox.h / 2) }}
                  >
                    {Math.round(selBox.y - selBox.h / 2)}
                  </span>
                  <span
                    className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#134f49] px-0.5 font-semibold text-[#00d9c0] [writing-mode:vertical-rl]"
                    style={{ top: rulerY(selBox.y + selBox.h / 2) }}
                  >
                    {Math.round(selBox.y + selBox.h / 2)}
                  </span>
                </>
              )}
              {rulerNums.map((n) => (
                <span
                  key={n}
                  className={`absolute left-1/2 -translate-x-1/2 [writing-mode:vertical-rl] ${n === 0 ? "pt-0.5" : "-translate-y-1/2"}`}
                  style={{ top: rulerY(n) }}
                >
                  {n}
                </span>
              ))}
            </div>

            {/* blank light canvas, rounded corners against the dark chrome */}
            <div
              ref={canvasWrapRef}
              className={`relative min-h-110 flex-1 overflow-hidden rounded-[10px] ${spaceDown ? "cursor-grab" : tool !== "select" ? "cursor-crosshair" : ""}`}
              style={{
                backgroundColor:
                  design.background === "transparent"
                    ? CANVAS_BG
                    : design.background,
              }}
              onPointerDown={(e) => {
                if (!spaceDown && e.button !== 1) return;
                e.preventDefault();
                pan.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  camX: cam.x,
                  camY: cam.y,
                };
                (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
              }}
              onPointerMove={(e) => {
                const p = pan.current;
                if (!p) return;
                setCam({
                  x: p.camX + (e.clientX - p.startX),
                  y: p.camY + (e.clientY - p.startY),
                });
              }}
              onPointerUp={() => {
                pan.current = null;
              }}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes("Files")) {
                  e.preventDefault();
                  setDragOver(true);
                }
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const fs = Array.from(e.dataTransfer.files ?? []);
                if (!fs.length) return;
                const rect = (
                  e.currentTarget as HTMLDivElement
                ).getBoundingClientRect();
                void importImages(fs, {
                  x: (e.clientX - rect.left - cam.x) / zoom,
                  y: (e.clientY - rect.top - cam.y) / zoom,
                });
              }}
            >
              {dragOver && (
                <div className="pointer-events-none absolute inset-3 z-30 grid place-items-center rounded-[10px] border-2 border-dashed border-[#00c9ae] bg-[#00c9ae]/10">
                  <span className="rounded-md bg-[#101012] px-3 py-1.5 text-sm font-semibold text-[#00d9c0]">
                    Drop image to import
                  </span>
                </div>
              )}
              <svg
                ref={svgRef}
                className={`absolute inset-0 h-full w-full touch-none ${tool === "pen" || tool === "shape" || tool === "board" || tool === "text" ? "cursor-crosshair" : ""}`}
                onPointerDown={onCanvasDown}
                onPointerMove={onCanvasMove}
                onPointerUp={onCanvasUp}
                onPointerCancel={onCanvasCancel}
              >
                <defs>
                  <pattern
                    id="pixel-grid"
                    width="10"
                    height="10"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M10 0H0V10"
                      fill="none"
                      stroke="#0070e4"
                      strokeWidth="0.5"
                      opacity="0.35"
                    />
                  </pattern>
                  <pattern
                    id="board-checker"
                    width="16"
                    height="16"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="16" height="16" fill="#fafafa" />
                    <rect width="8" height="8" fill="#e4e4e7" />
                    <rect x="8" y="8" width="8" height="8" fill="#e4e4e7" />
                  </pattern>
                  {boards.map((b) => (
                    <clipPath key={b.id} id={`board-clip-${b.id}`}>
                      <rect
                        x={b.x - b.w / 2}
                        y={b.y - b.h / 2}
                        width={b.w}
                        height={b.h}
                      />
                    </clipPath>
                  ))}
                </defs>
                <rect
                  data-bg="1"
                  x={-100000}
                  y={-100000}
                  width={200000}
                  height={200000}
                  fill="transparent"
                />
                <g transform={`translate(${cam.x} ${cam.y}) scale(${zoom})`}>
                  {showGrid && (
                    <rect
                      x={-5000}
                      y={-5000}
                      width={10000}
                      height={10000}
                      fill="url(#pixel-grid)"
                      pointerEvents="none"
                    />
                  )}
                  {boards
                    .filter((b) => !b.hidden)
                    .map((b) => (
                      <g key={b.id} opacity={b.opacity ?? 1}>
                        <text
                          x={b.x - b.w / 2}
                          y={b.y - b.h / 2 - 8 / zoom}
                          fontSize={12 / zoom}
                          fontWeight="500"
                          pointerEvents="none"
                          fill={b.id === selectedId ? "#00a88f" : "#64748b"}
                        >
                          {b.name}
                        </text>
                        <rect
                          x={b.x - b.w / 2}
                          y={b.y - b.h / 2}
                          width={b.w}
                          height={b.h}
                          fill={
                            b.fill === "transparent" || b.fill === "none"
                              ? "url(#board-checker)"
                              : b.fill
                          }
                          fillOpacity={b.fillOpacity ?? 1}
                          stroke="rgba(0,0,0,0.12)"
                          strokeWidth={1 / zoom}
                          className={
                            tool === "select"
                              ? "cursor-move"
                              : "cursor-crosshair"
                          }
                          onPointerDown={(e) => startBoardDrag(e, b)}
                        />
                      </g>
                    ))}
                  {design.elements
                    .filter((e) => !e.hidden && !e.boardId)
                    .map(renderElement)}
                  {boards
                    .filter((b) => !b.hidden)
                    .map((b) => (
                      <g
                        key={`contents-${b.id}`}
                        clipPath={`url(#board-clip-${b.id})`}
                      >
                        {design.elements
                          .filter((e) => !e.hidden && e.boardId === b.id)
                          .map(renderElement)}
                      </g>
                    ))}
                  {drawPreview && (drawPreview.w > 0 || drawPreview.h > 0) && (
                    <g pointerEvents="none">
                      {tool === "board" ? (
                        <rect
                          x={drawPreview.x - drawPreview.w / 2}
                          y={drawPreview.y - drawPreview.h / 2}
                          width={drawPreview.w}
                          height={drawPreview.h}
                          fill="#ffffff"
                        />
                      ) : tool === "text" ? (
                        <rect
                          x={drawPreview.x - drawPreview.w / 2}
                          y={drawPreview.y - drawPreview.h / 2}
                          width={drawPreview.w}
                          height={drawPreview.h}
                          fill="none"
                        />
                      ) : (
                        <g
                          transform={`translate(${drawPreview.x} ${drawPreview.y})`}
                          opacity={0.85}
                          dangerouslySetInnerHTML={{
                            __html: canvasElementInnerSvg(
                              makeElement(armedShape, {
                                fill:
                                  armedShape === "line" ? "none" : "#b6b6b6",
                                stroke:
                                  armedShape === "line" ? "#111827" : "none",
                                w: Math.max(8, drawPreview.w),
                                h: Math.max(8, drawPreview.h),
                                strokeWidth: 5,
                                radius:
                                  armedShape === "roundedRect"
                                    ? Math.min(
                                        24,
                                        Math.max(6, drawPreview.w * 0.14),
                                      )
                                    : 0,
                              }),
                            ),
                          }}
                        />
                      )}
                      <rect
                        x={drawPreview.x - drawPreview.w / 2}
                        y={drawPreview.y - drawPreview.h / 2}
                        width={drawPreview.w}
                        height={drawPreview.h}
                        fill="none"
                        stroke="#00c9ae"
                        strokeWidth={1.2 / zoom}
                      />
                      {(
                        [
                          [-1, -1],
                          [1, -1],
                          [-1, 1],
                          [1, 1],
                        ] as const
                      ).map(([sx, sy]) => (
                        <circle
                          key={`${sx},${sy}`}
                          cx={drawPreview.x + (sx * drawPreview.w) / 2}
                          cy={drawPreview.y + (sy * drawPreview.h) / 2}
                          r={4.5 / zoom}
                          fill="#ffffff"
                          stroke="#00c9ae"
                          strokeWidth={1.2 / zoom}
                        />
                      ))}
                      <g
                        transform={`translate(${drawPreview.x} ${drawPreview.y + drawPreview.h / 2 + 16 / zoom})`}
                      >
                        <rect
                          x={-34 / zoom}
                          y={-10 / zoom}
                          width={68 / zoom}
                          height={20 / zoom}
                          rx={3 / zoom}
                          fill="#00c9ae"
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={12 / zoom}
                          fontWeight="700"
                          fill="#ffffff"
                        >
                          {Math.round(drawPreview.w)} x{" "}
                          {Math.round(drawPreview.h)}
                        </text>
                      </g>
                    </g>
                  )}
                  {guides.x !== null && (
                    <line
                      x1={guides.x}
                      y1={-5000}
                      x2={guides.x}
                      y2={5000}
                      stroke="#e6007e"
                      strokeWidth={1 / zoom}
                      pointerEvents="none"
                    />
                  )}
                  {guides.y !== null && (
                    <line
                      x1={-5000}
                      y1={guides.y}
                      x2={5000}
                      y2={guides.y}
                      stroke="#e6007e"
                      strokeWidth={1 / zoom}
                      pointerEvents="none"
                    />
                  )}
                  {showKeylines &&
                    (() => {
                      const kb =
                        selectedBoard ??
                        boards.find((b) => b.id === selected?.boardId) ??
                        (boards.length === 1 ? boards[0] : null);
                      if (!kb || kb.hidden) return null;
                      const u = Math.min(kb.w, kb.h) / 24;
                      const cx = kb.x, cy = kb.y;
                      const shapes: React.ReactNode[] = [];
                      const common = {
                        fill: "none",
                        stroke: "#00a88f",
                        strokeWidth: 1 / zoom,
                        strokeDasharray: `${5 / zoom} ${4 / zoom}`,
                        pointerEvents: "none" as const,
                        opacity: 0.75,
                      };
                      // live area (20/24) + padding (2/24)
                      shapes.push(
                        <rect key="live" x={cx - 10 * u} y={cy - 10 * u} width={20 * u} height={20 * u} {...common} />,
                        <circle key="circle" cx={cx} cy={cy} r={10 * u} {...common} />,
                        <rect key="square" x={cx - 9 * u} y={cy - 9 * u} width={18 * u} height={18 * u} {...common} />,
                        <rect key="rectH" x={cx - 10 * u} y={cy - 8 * u} width={20 * u} height={16 * u} {...common} />,
                        <rect key="rectV" x={cx - 8 * u} y={cy - 10 * u} width={16 * u} height={20 * u} {...common} />,
                        <line key="d1" x1={cx - 10 * u} y1={cy - 10 * u} x2={cx + 10 * u} y2={cy + 10 * u} {...common} />,
                        <line key="d2" x1={cx + 10 * u} y1={cy - 10 * u} x2={cx - 10 * u} y2={cy + 10 * u} {...common} />,
                        <line key="cx" x1={cx} y1={cy - 12 * u} x2={cx} y2={cy + 12 * u} {...common} />,
                        <line key="cy" x1={cx - 12 * u} y1={cy} x2={cx + 12 * u} y2={cy} {...common} />,
                      );
                      return <g pointerEvents="none">{shapes}</g>;
                    })()}
                  {selectedIds.length > 1 &&
                    design.elements
                      .filter(
                        (el) =>
                          selectedIds.includes(el.id) &&
                          el.id !== selectedId &&
                          !el.hidden,
                      )
                      .map((el) => (
                        <rect
                          key={`multi-${el.id}`}
                          x={el.x - el.w / 2}
                          y={el.y - el.h / 2}
                          width={el.w}
                          height={el.h}
                          transform={`rotate(${el.rotation} ${el.x} ${el.y})`}
                          fill="none"
                          stroke="#00c9ae"
                          strokeWidth={1.2 / zoom}
                          pointerEvents="none"
                        />
                      ))}
                  {selBox && !(selBox as IconElement).hidden && (
                    <g
                      transform={`rotate(${selected?.rotation ?? 0} ${selBox.x} ${selBox.y})`}
                    >
                      <rect
                        x={selBox.x - selBox.w / 2}
                        y={selBox.y - selBox.h / 2}
                        width={selBox.w}
                        height={selBox.h}
                        fill="none"
                        pointerEvents="none"
                        stroke="#00c9ae"
                        strokeWidth={1.2 / zoom}
                      />
                      {(
                        [
                          [-1, -1],
                          [0, -1],
                          [1, -1],
                          [-1, 0],
                          [1, 0],
                          [-1, 1],
                          [0, 1],
                          [1, 1],
                        ] as const
                      ).map(([sx, sy]) => (
                        <circle
                          key={`${sx},${sy}`}
                          cx={selBox.x + (sx * selBox.w) / 2}
                          cy={selBox.y + (sy * selBox.h) / 2}
                          r={4.5 / zoom}
                          fill="#ffffff"
                          stroke="#00c9ae"
                          strokeWidth={1.2 / zoom}
                          className={
                            tool !== "select"
                              ? "cursor-crosshair"
                              : sx === 0
                                ? "cursor-ns-resize"
                                : sy === 0
                                  ? "cursor-ew-resize"
                                  : sx * sy > 0
                                    ? "cursor-nwse-resize"
                                    : "cursor-nesw-resize"
                          }
                          onPointerDown={(e) => startResize(e, sx, sy)}
                        />
                      ))}
                      <g
                        transform={`translate(${selBox.x} ${selBox.y + selBox.h / 2 + 16 / zoom})`}
                      >
                        <rect
                          x={-34 / zoom}
                          y={-10 / zoom}
                          width={68 / zoom}
                          height={20 / zoom}
                          rx={3 / zoom}
                          fill="#00c9ae"
                          pointerEvents="none"
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={12 / zoom}
                          fontWeight="700"
                          fill="#ffffff"
                          pointerEvents="none"
                        >
                          {Math.round(selBox.w)} x {Math.round(selBox.h)}
                        </text>
                      </g>
                    </g>
                  )}
                  {draftPath && draftPath.length > 1 && (
                    <polyline
                      points={draftPath.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill="none"
                      stroke={penColor}
                      strokeWidth={penWidth}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                  )}
                </g>
              </svg>

              {editingText && (
                <textarea
                  autoFocus
                  value={editingText.text ?? ""}
                  aria-label="Edit text"
                  onFocus={(e) => {
                    beginTx();
                    e.currentTarget.select();
                  }}
                  onBlur={() => {
                    endTx();
                    setEditingTextId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      (e.target as HTMLTextAreaElement).blur();
                    }
                    e.stopPropagation();
                  }}
                  onChange={(e) =>
                    updateEl(editingText.id, {
                      text: e.target.value.slice(0, 60),
                    })
                  }
                  className="absolute z-30 resize-none overflow-hidden bg-transparent text-center outline-none ring-1 ring-[#00c9ae]"
                  style={{
                    left: cam.x + (editingText.x - editingText.w / 2) * zoom,
                    top: cam.y + (editingText.y - editingText.h / 2) * zoom,
                    width: Math.max(60, editingText.w * zoom),
                    height: Math.max(36, editingText.h * zoom),
                    fontFamily: editingText.fontFamily ?? "Source Sans Pro",
                    fontSize: (editingText.fontSize ?? 32) * zoom,
                    fontWeight: editingText.fontWeight ?? 400,
                    color:
                      editingText.fill === "none"
                        ? "#111827"
                        : editingText.fill,
                    lineHeight: 1.1,
                  }}
                />
              )}

              {/* bottom-left palette box (Penpot style: droplet + T only) */}
              <div className="absolute bottom-3 left-3 z-20">
                {palette === "color" && (
                  <div className="absolute bottom-full left-0 mb-2 w-52 rounded-lg border border-white/10 bg-[#101012] p-3 shadow-2xl">
                    <div className="grid grid-cols-7 gap-1.5">
                      {PRESETS.map((c) => (
                        <button
                          key={c}
                          title={c}
                          aria-label={`Color ${c}`}
                          onClick={() => {
                            if (selected) {
                              beginTx();
                              updateEl(selected.id, { fill: c });
                              setTimeout(endTx, 0);
                            } else setPenColor(c);
                          }}
                          className={`h-5 w-5 rounded-full border ${(selected ? selected.fill : penColor) === c ? "border-[#00d9c0] ring-1 ring-[#00d9c0]" : "border-white/25"}`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div className="mt-3">
                      {colorRow(
                        selected ? "Fill" : "Pen color",
                        selected ? selected.fill : penColor,
                        (v) => {
                          if (selected) updateEl(selected.id, { fill: v });
                          else setPenColor(v);
                        },
                        !!selected,
                      )}
                    </div>
                    {tool === "pen" && (
                      <div className="mt-3">
                        {slider("Pen width", penWidth, 1, 60, 0.5, setPenWidth)}
                      </div>
                    )}
                  </div>
                )}
                {palette === "text" && (
                  <div className="absolute bottom-full left-0 mb-2 w-52 space-y-3 rounded-lg border border-white/10 bg-[#101012] p-3 shadow-2xl">
                    {selected?.type === "text" ? (
                      <>
                        <input
                          value={selected.text ?? ""}
                          maxLength={60}
                          aria-label="Text"
                          onFocus={beginTx}
                          onBlur={endTx}
                          onChange={(e) =>
                            updateEl(selected.id, { text: e.target.value })
                          }
                          className="w-full rounded-md bg-[#212325] px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-teal-300/50"
                        />
                        {slider(
                          "Font size",
                          selected.fontSize ?? 72,
                          8,
                          600,
                          1,
                          (v) => updateEl(selected.id, { fontSize: v }),
                        )}
                        <select
                          value={selected.fontWeight ?? 800}
                          aria-label="Font weight"
                          onChange={(e) =>
                            updateEl(
                              selected.id,
                              { fontWeight: Number(e.target.value) },
                              true,
                            )
                          }
                          className="w-full rounded-md bg-[#212325] px-3 py-2 text-sm text-white outline-none"
                        >
                          {[400, 600, 700, 800, 900].map((w) => (
                            <option key={w} value={w}>
                              {w}
                            </option>
                          ))}
                        </select>
                      </>
                    ) : (
                      <>
                        <p className="text-xs leading-relaxed text-slate-400">
                          There are no typography styles in your library yet
                        </p>
                        <button
                          className={`${btn} w-full`}
                          onClick={() => {
                            armShape("text");
                            setPalette(null);
                          }}
                        >
                          Add text
                        </button>
                      </>
                    )}
                  </div>
                )}
                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#101012] px-2 py-2 shadow-2xl">
                  <button
                    onClick={() =>
                      setPalette((p) => (p === "color" ? null : "color"))
                    }
                    title="Color"
                    aria-label="Color palette"
                    aria-expanded={palette === "color"}
                    className={`grid h-8 w-8 place-items-center rounded-md transition ${palette === "color" ? "bg-[#2d3434] text-[#00d9c0]" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    >
                      <path d="M12 3c3.5 4.2 6 7.6 6 11a6 6 0 1 1-12 0c0-3.4 2.5-6.8 6-11z" />
                    </svg>
                  </button>
                  <button
                    onClick={() =>
                      setPalette((p) => (p === "text" ? null : "text"))
                    }
                    title="Typography"
                    aria-label="Typography"
                    aria-expanded={palette === "text"}
                    className={`grid h-8 w-8 place-items-center rounded-md transition ${palette === "text" ? "bg-[#2d3434] text-[#00d9c0]" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    >
                      <path d="M4 5h16M12 5v14" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* FLOATING TOOLBAR (Penpot style, overlapping canvas top) */}
          <div className="pointer-events-none absolute inset-x-0 top-9 z-40 flex justify-center px-2">
            <div className="pointer-events-auto relative flex max-w-full items-center gap-0.5 rounded-lg border border-white/10 bg-[#101012] px-1.5 py-1.5 shadow-2xl shadow-black/60">
              <button
                className={toolBtn(tool === "select")}
                onClick={() => {
                  setTool("select");
                  setShapeMenu(false);
                  setBoardMenu(false);
                }}
                aria-pressed={tool === "select"}
                aria-label="Move"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                >
                  <path d="M5 3l14 8-6.5 1.5L9 19z" />
                </svg>
                <span className={tip}>Move (V)</span>
              </button>
              <div className="relative shrink-0">
                <button
                  className={toolBtn(showGrid || tool === "board" || boardMenu)}
                  onClick={() => {
                    setBoardMenu((o) => !o);
                    setShapeMenu(false);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={boardMenu}
                  aria-label="Board or grid"
                  title="Board (B)"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
                  </svg>
                  <span className="absolute bottom-1 right-1 h-0 w-0 border-b-4 border-l-4 border-b-slate-400 border-l-transparent" />
                  <span className={tip}>Board (B)</span>
                </button>
                {boardMenu && (
                  <div
                    role="menu"
                    className="absolute left-1/2 top-full z-50 mt-3 w-48 -translate-x-1/2 overflow-hidden rounded-lg border border-white/10 bg-[#101012] py-1.5 shadow-2xl shadow-black/70"
                  >
                    <button
                      role="menuitem"
                      onClick={() => {
                        setTool("board");
                        setBoardMenu(false);
                      }}
                      className={`flex w-full items-center gap-3 px-3.5 py-2 text-left text-sm transition ${
                        tool === "board"
                          ? "bg-[#2d3434] font-semibold text-[#00d9c0]"
                          : "text-slate-200 hover:bg-white/5"
                      }`}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <rect x="3" y="3" width="18" height="18" rx="1" />
                      </svg>
                      <span className="flex-1">Board</span>
                      <span className="text-xs opacity-70">B</span>
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => {
                        setShowGrid((g) => !g);
                        setBoardMenu(false);
                      }}
                      className={`flex w-full items-center gap-3 px-3.5 py-2 text-left text-sm transition ${
                        showGrid
                          ? "bg-[#2d3434] font-semibold text-[#00d9c0]"
                          : "text-slate-200 hover:bg-white/5"
                      }`}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
                      </svg>
                      <span className="flex-1">Grid</span>
                      <span className="text-xs opacity-70">G</span>
                    </button>
                    {(
                      [
                        ["Snap to pixel", snapPixel, () => setSnapPixel((v) => !v)],
                        ["Keylines", showKeylines, () => setShowKeylines((v) => !v)],
                      ] as const
                    ).map(([label, on, toggle]) => (
                      <button
                        key={label}
                        role="menuitem"
                        onClick={() => {
                          toggle();
                          setBoardMenu(false);
                        }}
                        className={`flex w-full items-center gap-3 px-3.5 py-2 text-left text-sm transition ${
                          on
                            ? "bg-[#2d3434] font-semibold text-[#00d9c0]"
                            : "text-slate-200 hover:bg-white/5"
                        }`}
                      >
                        <span className="flex-1">{label}</span>
                        <span className="text-xs opacity-70">
                          {on ? "On" : "Off"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="relative shrink-0">
                <button
                  className={toolBtn(shapeMenu || tool === "shape")}
                  onClick={() => {
                    setShapeMenu((o) => !o);
                    setBoardMenu(false);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={shapeMenu}
                  aria-label="Shapes"
                  title={`${lastShapeMeta.label} — click for shape menu`}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="4" y="4" width="16" height="16" rx="1" />
                  </svg>
                  <span className="absolute bottom-1 right-1 h-0 w-0 border-b-4 border-l-4 border-b-slate-400 border-l-transparent" />
                  <span className={tip}>{lastShapeMeta.label}</span>
                </button>
                {shapeMenu && (
                  <div
                    role="menu"
                    className="absolute left-1/2 top-full z-50 mt-3 w-60 -translate-x-1/2 overflow-hidden rounded-lg border border-white/10 bg-[#101012] py-1.5 shadow-2xl shadow-black/70"
                  >
                    {SHAPES.filter((x) => x.type !== "text").map((sh) => (
                      <button
                        key={sh.type}
                        role="menuitem"
                        onClick={() => armShape(sh.type)}
                        className={`flex w-full items-center gap-3 px-3.5 py-2 text-left text-sm transition ${
                          sh.type === lastShape
                            ? "bg-[#2d3434] font-semibold text-[#00d9c0]"
                            : "text-slate-200 hover:bg-white/5"
                        }`}
                      >
                        <span className="w-5 text-center">{sh.glyph}</span>
                        <span className="flex-1">{sh.label}</span>
                        {shapeShortcut[sh.type] && (
                          <span className="text-xs opacity-70">
                            {shapeShortcut[sh.type]}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                className={toolBtn(tool === "text")}
                onClick={() => {
                  setTool("text");
                  setShapeMenu(false);
                  setBoardMenu(false);
                }}
                aria-pressed={tool === "text"}
                aria-label="Text"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                >
                  <path d="M4 5h16M12 5v14" />
                </svg>
                <span className={tip}>Text (T)</span>
              </button>
              <button
                className={toolBtn(false)}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Import image"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <circle cx="9" cy="10" r="2" />
                  <path d="M3 18l5-5 4 4 3-3 6 6" />
                </svg>
                <span className={tip}>Image (import)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif"
                multiple
                className="hidden"
                aria-label="Import image files"
                onChange={(e) => {
                  const fs = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (fs.length) void importImages(fs);
                }}
              />
              <button
                className={toolBtn(tool === "pen")}
                onClick={() => {
                  setTool("pen");
                  setShapeMenu(false);
                  setBoardMenu(false);
                }}
                aria-pressed={tool === "pen"}
                aria-label="Pen"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                >
                  <path d="M4 20c6-1 4-14 10-15 4-.7 6 3 4 6-1.6 2.4-5 1-6-1" />
                  <circle
                    cx="4"
                    cy="20"
                    r="1.4"
                    fill="currentColor"
                    stroke="none"
                  />
                </svg>
                <span className="absolute bottom-1 right-1 h-0 w-0 border-b-4 border-l-4 border-b-slate-400 border-l-transparent" />
                <span className={tip}>Curve (Shift+C)</span>
              </button>
              <span className="mx-0.5 h-6 w-px shrink-0 bg-white/10" aria-hidden />
              <button
                className={toolBtn(aiOpen)}
                onClick={() => {
                  setAiOpen((o) => !o);
                  setShapeMenu(false);
                  setBoardMenu(false);
                  setAiError("");
                }}
                aria-pressed={aiOpen}
                aria-label="AI icon assistant"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                >
                  <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" />
                  <path d="M19 15.5l.8 2.2 2.2.8-2.2.8L19 21.5l-.8-2.2-2.2-.8 2.2-.8z" />
                </svg>
                <span className={tip}>AI icon</span>
              </button>
              {aiOpen && (
                <div className="absolute left-1/2 top-full z-50 mt-3 w-104 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg border border-white/10 bg-[#101012] p-3.5 shadow-2xl shadow-black/70">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    AI icon assistant
                  </p>
                  <textarea
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        void runAi("generate");
                      }
                    }}
                    rows={2}
                    maxLength={500}
                    autoFocus
                    placeholder="Describe an icon… e.g. rocket badge, purple gradient"
                    aria-label="AI icon prompt"
                    className="mt-2 w-full resize-none rounded-md border border-white/10 bg-white/6 px-2.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#00d9c0]/60 focus:outline-none"
                  />
                  <div className="mt-3 grid grid-cols-2 items-start gap-3">               
                    <label className="block text-[11px] font-semibold text-slate-400">
                      Model
                      <span className="mt-1.5 block">
                    <select
                      value={aiModel}
                      onChange={(e) => {
                        setAiModel(e.target.value);
                        try {
                          localStorage.setItem(
                            "niconhub-ai-model",
                            e.target.value,
                          );
                        } catch {
                          /* private mode */
                        }
                      }}
                      aria-label="AI model"
                      className="w-full min-w-0 rounded-md border border-white/10 bg-[#212325] px-2 py-1.5 text-xs font-semibold text-slate-200 focus:border-[#00d9c0]/60 focus:outline-none"
                    >
                      <option value="auto">Auto — recommended</option>
                      <option value="gemini-3.8-flash">
                        Gemini 3.8 Flash — best quality
                      </option>
                      <option value="gemini-flash-latest">
                        Gemini Flash Latest — balanced
                      </option>
                      <option value="gemini-3.6-flash">
                        Gemini 3.6 Flash
                      </option>
                      <option value="gemini-3.5-flash-lite">
                        Gemini 3.5 Flash Lite — fastest
                      </option>
                      <option value="gemini-flash-lite-latest">
                        Gemini Flash Lite Latest
                      </option>
                    </select>
                      </span>
                    </label>
                    <label className="block text-[11px] font-semibold text-slate-400">
                      Style
                      <span className="mt-1.5 block">
                        <select
                          value={aiStyle}
                          onChange={(e) => setAiStyle(e.target.value)}
                          aria-label="AI style"
                          className="w-full min-w-0 rounded-md border border-white/10 bg-[#212325] px-2 py-1.5 text-xs font-semibold text-slate-200 focus:border-[#00d9c0]/60 focus:outline-none"
                        >
                          <option value="rich">✨ Rich</option>
                          <option value="minimal">Minimal</option>
                          <option value="outline">Outline</option>
                          <option value="filled">Filled</option>
                          <option value="bold">Bold</option>
                        </select>
                      </span>
                    </label>
                  </div>
                  {aiError && (
                    <p className="mt-2 rounded-md border border-amber-400/30 bg-amber-500/10 px-2.5 py-2 text-xs leading-relaxed text-amber-200">
                      {aiError}
                    </p>
                  )}
                  <div className="mt-2.5 flex gap-2">
                    <button
                      onClick={() => void runAi("another")}
                      disabled={!!aiBusy}
                      title="Same idea, a fresh creative direction — different angle, palette or metaphor"
                      className="flex-1 rounded-md border border-white/10 bg-[#212325] px-3 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
                    >
                      {aiBusy === "another" ? "Rolling…" : "🎲 Another"}
                    </button>
                    <button
                      onClick={() => void runAi("generate")}
                      disabled={!!aiBusy}
                      className="flex-1 rounded-md bg-[#00d9c0] px-3 py-2 text-sm font-bold text-[#06231e] transition hover:bg-[#2ee6cf] disabled:opacity-50"
                    >
                      {aiBusy === "generate" ? "Generating…" : "✨ Generate"}
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                    Generate creates a new board. 🎲 Another spins the same
                    idea in a fresh creative direction — keep clicking for
                    more variations.
                  </p>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* RIGHT: design / preview / export */}
        <aside className="order-3 w-full shrink-0 bg-[#18181a] lg:w-75 lg:overflow-y-auto">
          <div className="px-4 pb-3 pt-4">
            <div className="flex items-center gap-1">
              <span className="flex-1" />
              <div className="relative">
                <button
                  onClick={() => setZoomMenu((o) => !o)}
                  title="Zoom"
                  aria-haspopup="menu"
                  aria-expanded={zoomMenu}
                  className="rounded-md px-1.5 py-1 text-xs tabular-nums text-slate-300 transition hover:bg-white/5 hover:text-white"
                >
                  {Math.round(zoom * 100)}%
                </button>
                {zoomMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-50 mt-1 w-44 overflow-hidden rounded-lg border border-white/10 bg-[#101012] py-1.5 shadow-2xl shadow-black/70"
                  >
                    {[
                      {
                        label: "Zoom in",
                        hint: "+",
                        fn: () =>
                          setZoom((z) =>
                            Math.min(4, Math.round((z + 0.1) * 100) / 100),
                          ),
                      },
                      {
                        label: "Zoom out",
                        hint: "−",
                        fn: () =>
                          setZoom((z) =>
                            Math.max(0.1, Math.round((z - 0.1) * 100) / 100),
                          ),
                      },
                      {
                        label: "Zoom to 100%",
                        hint: "0",
                        fn: () => setZoom(1),
                      },
                      {
                        label: "Zoom to fit",
                        hint: "",
                        fn: () => setZoom(0.8),
                      },
                    ].map((item) => (
                      <button
                        key={item.label}
                        role="menuitem"
                        onClick={() => {
                          item.fn();
                          setZoomMenu(false);
                        }}
                        className="flex w-full items-center px-3.5 py-2 text-left text-sm text-slate-200 transition hover:bg-white/5"
                      >
                        <span className="flex-1">{item.label}</span>
                        {item.hint && (
                          <span className="text-xs text-slate-500">
                            {item.hint}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={undo}
                disabled={!past.current.length}
                title="Undo · Ctrl+Z"
                aria-label="Undo"
                className="grid h-7 w-7 place-items-center rounded-md text-slate-300 transition hover:bg-white/5 hover:text-white disabled:opacity-30"
              >
                ↩
              </button>
              <button
                onClick={redo}
                disabled={!future.current.length}
                title="Redo · Ctrl+Shift+Z"
                aria-label="Redo"
                className="grid h-7 w-7 place-items-center rounded-md text-slate-300 transition hover:bg-white/5 hover:text-white disabled:opacity-30"
              >
                ↪
              </button>
              <button
                onClick={() => setShowPublish(true)}
                disabled={
                  !design.elements.some((e) => e.type !== "image" && !e.hidden)
                }
                title="Publish to Community"
                aria-label="Publish to Community"
                className="grid h-7 w-7 place-items-center rounded-md text-slate-300 transition hover:bg-white/5 hover:text-[#00d9c0] disabled:opacity-30"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 15V3m0 0L8 7m4-4 4 4" />
                  <path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
                </svg>
              </button>
            </div>

            <div
              className="mt-4 flex rounded-lg bg-black/60 p-1"
              role="tablist"
              aria-label="Right panel"
            >
              <button
                role="tab"
                aria-selected={rightTab === "design"}
                className={segTab(rightTab === "design")}
                onClick={() => setRightTab("design")}
              >
                Design
              </button>
              <button
                role="tab"
                aria-selected={rightTab === "preview"}
                className={segTab(rightTab === "preview")}
                onClick={() => setRightTab("preview")}
              >
                Preview
              </button>
              <button
                role="tab"
                aria-selected={rightTab === "export"}
                className={segTab(rightTab === "export")}
                onClick={() => setRightTab("export")}
              >
                Export
              </button>
            </div>
          </div>

          {rightTab === "design" && (
            <>
              {selectedIds.length > 1 &&
                section(
                  "boolean",
                  `Boolean · ${selectedIds.length} selected`,
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ["union", "Union", "Join shapes into one"],
                          ["subtract", "Subtract", "First shape minus the rest"],
                          ["intersect", "Intersect", "Keep only the overlap"],
                          ["exclude", "Exclude", "Keep everything except overlap"],
                        ] as const
                      ).map(([op, label, title]) => (
                        <button
                          key={op}
                          className={btn}
                          title={title}
                          onClick={() => applyBoolean(op)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      Shift+click adds shapes. Subtract cuts the later
                      shapes out of the first one selected.
                    </p>
                  </div>,
                )}
              {!selected && !selectedBoard && (
                <section className="border-t border-white/5 px-4 py-4">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Canvas background
                  </h2>
                  <div className="mt-2 flex items-center gap-2 rounded-md bg-[#212325] px-2.5 py-2">
                    <span
                      className="h-5 w-5 shrink-0 rounded border border-white/25"
                      style={{
                        backgroundColor:
                          design.background === "transparent"
                            ? CANVAS_BG
                            : design.background,
                      }}
                    />
                    <HexInput
                      ariaLabel="Canvas background hex"
                      value={
                        design.background === "transparent"
                          ? CANVAS_BG
                          : design.background
                      }
                      placeholder="E8E9EA"
                      onApply={(hex) =>
                        setDesign({ ...design, background: hex })
                      }
                      beginTx={beginTx}
                      endTx={endTx}
                      className="w-full min-w-0 bg-transparent font-mono text-[13px] uppercase tracking-wide text-slate-100 outline-none placeholder:text-slate-500"
                    />
                    <ColorPickerButton
                      value={
                        design.background === "transparent"
                          ? CANVAS_BG
                          : design.background
                      }
                      label="Canvas background"
                      onChange={(hex) =>
                        setDesign({ ...design, background: hex })
                      }
                      beginTx={beginTx}
                      endTx={endTx}
                      className="block h-6 w-8 cursor-pointer rounded border border-white/20"
                    />
                  </div>
                  <h2 className="mt-5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Pixel grid color
                  </h2>
                  <div className="mt-2 flex items-center gap-2 rounded-md bg-[#212325] px-2.5 py-2">
                    <span className="h-5 w-5 shrink-0 rounded border border-white/25 bg-[#0070e4]" />
                    <span className="flex-1 font-mono text-[13px] uppercase tracking-wide text-slate-100">
                      0070E4
                    </span>
                    <button
                      onClick={() => setShowGrid((g) => !g)}
                      aria-pressed={showGrid}
                      title="Toggle grid (G)"
                      className={`rounded px-2 py-0.5 text-[11px] font-bold ${showGrid ? "bg-[#2d3434] text-[#00d9c0]" : "text-slate-400 hover:text-white"}`}
                    >
                      % 20
                    </button>
                  </div>
                  <div className="mt-4 space-y-2">
                    {(
                      [
                        ["Snap to pixel", snapPixel, () => setSnapPixel((v) => !v),
                          "Move/resize/draw lands on whole pixels - crisp small icons"],
                        ["Keylines", showKeylines, () => setShowKeylines((v) => !v),
                          "Material keyline guides inside the board"],
                      ] as const
                    ).map(([label, on, toggle, title]) => (
                      <button
                        key={label}
                        onClick={toggle}
                        aria-pressed={on}
                        title={title}
                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-[13px] transition ${on ? "bg-[#2d3434] font-semibold text-[#00d9c0]" : "bg-[#212325] text-slate-300 hover:text-white"}`}
                      >
                        <span>{label}</span>
                        <span className="text-[11px]">{on ? "On" : "Off"}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {(selected || selectedBoard) && (
                <section className="border-t border-white/5 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="flex-1 rounded-md bg-[#212325] px-2.5 py-2 text-[13px] text-slate-200">
                      Normal
                    </span>
                    <label
                      className="flex w-24 cursor-ew-resize touch-none items-center gap-1 rounded-md bg-[#212325] px-2.5 py-2 text-[11px] text-slate-500"
                      title="Drag to adjust opacity"
                      onPointerDown={scrub(
                        Math.round(
                          (selected?.opacity ?? selectedBoard?.opacity ?? 1) *
                            100,
                        ),
                        0,
                        100,
                        (v) => {
                          if (selected)
                            updateEl(selected.id, { opacity: v / 100 });
                          else if (selectedBoard)
                            updateBoard(selectedBoard.id, { opacity: v / 100 });
                        },
                      )}
                    >
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={5}
                        aria-label="Opacity percent"
                        value={Math.round(
                          (selected?.opacity ?? selectedBoard?.opacity ?? 1) *
                            100,
                        )}
                        onFocus={beginTx}
                        onBlur={endTx}
                        onChange={(e) => {
                          const v =
                            Math.min(
                              100,
                              Math.max(0, Number(e.target.value) || 0),
                            ) / 100;
                          if (selected) updateEl(selected.id, { opacity: v });
                          else if (selectedBoard)
                            updateBoard(selectedBoard.id, { opacity: v });
                        }}
                        className="w-full min-w-0 bg-transparent text-right text-[13px] tabular-nums text-slate-100 outline-none"
                      />
                      %
                    </label>
                    {selected && (
                      <button
                        title={
                          selected.locked
                            ? "Unlock layer"
                            : "Lock layer (trace over it)"
                        }
                        aria-label={
                          selected.locked ? "Unlock layer" : "Lock layer"
                        }
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-md bg-[#212325] text-xs hover:text-white ${selected.locked ? "text-[#00d9c0]" : "text-slate-300"}`}
                        onClick={() =>
                          updateEl(
                            selected.id,
                            { locked: !selected.locked },
                            true,
                          )
                        }
                      >
                        <LockIcon locked={!!selected.locked} />
                      </button>
                    )}
                    <button
                      title="Toggle visibility"
                      aria-label="Toggle visibility"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-[#212325] text-xs text-slate-300 hover:text-white"
                      onClick={() => {
                        if (selected)
                          updateEl(
                            selected.id,
                            { hidden: !selected.hidden },
                            true,
                          );
                        else if (selectedBoard)
                          updateBoard(
                            selectedBoard.id,
                            { hidden: !selectedBoard.hidden },
                            true,
                          );
                      }}
                    >
                      <EyeIcon
                        hidden={!!(selected?.hidden ?? selectedBoard?.hidden)}
                      />
                    </button>
                  </div>
                </section>
              )}

              {selectedBoard && (
                <>
                  {section(
                    "layout",
                    "Layout",
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">
                          {selectedBoard.name}
                        </span>
                        <button
                          className={`${btn} px-2.5! py-1.5! text-xs hover:text-rose-300`}
                          title="Delete board"
                          aria-label="Delete board"
                          onClick={() => deleteBoard(selectedBoard.id)}
                        >
                          🗑
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {numField("W", selectedBoard.w, 20, 4000, 1, (v) =>
                          updateBoard(selectedBoard.id, { w: v }),
                        )}
                        {numField("H", selectedBoard.h, 20, 4000, 1, (v) =>
                          updateBoard(selectedBoard.id, { h: v }),
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {numField(
                          "X",
                          selectedBoard.x - selectedBoard.w / 2,
                          -4000,
                          4000,
                          1,
                          (v) =>
                            updateBoard(selectedBoard.id, {
                              x: v + selectedBoard.w / 2,
                            }),
                        )}
                        {numField(
                          "Y",
                          selectedBoard.y - selectedBoard.h / 2,
                          -4000,
                          4000,
                          1,
                          (v) =>
                            updateBoard(selectedBoard.id, {
                              y: v + selectedBoard.h / 2,
                            }),
                        )}
                      </div>
                    </div>,
                  )}
                  {section(
                    "fill",
                    "Fill",
                    <div>
                      {colorRow(
                        "Board fill",
                        selectedBoard.fill,
                        (v) => updateBoard(selectedBoard.id, { fill: v }),
                        true,
                        (selectedBoard.fillOpacity ?? 1) * 100,
                        (v) =>
                          updateBoard(selectedBoard.id, {
                            fillOpacity: v / 100,
                          }),
                      )}
                    </div>,
                  )}
                  {section(
                    "export",
                    "Export",
                    <div className="grid grid-cols-2 gap-2">
                      <button className={btn} onClick={exportSvg}>
                        ⬇ SVG
                      </button>
                      <button className={btn} onClick={exportPng}>
                        ⬇ PNG
                      </button>
                    </div>,
                  )}
                </>
              )}

              {selected?.type === "text" &&
                section(
                  "typography",
                  "Typography",
                  <div className="space-y-3">
                    <input
                      value={selected.text ?? ""}
                      maxLength={60}
                      aria-label="Text"
                      onFocus={beginTx}
                      onBlur={endTx}
                      onChange={(e) =>
                        updateEl(selected.id, { text: e.target.value })
                      }
                      className="w-full rounded-md bg-[#212325] px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-teal-300/50"
                    />
                    <select
                      value={selected.fontFamily ?? "Source Sans Pro"}
                      aria-label="Font family"
                      onChange={(e) =>
                        updateEl(
                          selected.id,
                          { fontFamily: e.target.value },
                          true,
                        )
                      }
                      className="w-full rounded-md bg-[#212325] px-3 py-2 text-sm text-white outline-none"
                    >
                      {FONT_FAMILIES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      {numField("A", selected.fontSize ?? 32, 8, 600, 1, (v) =>
                        updateEl(selected.id, { fontSize: v }),
                      )}
                      <select
                        value={selected.fontWeight ?? 400}
                        aria-label="Font weight"
                        onChange={(e) =>
                          updateEl(
                            selected.id,
                            { fontWeight: Number(e.target.value) },
                            true,
                          )
                        }
                        className="rounded-md bg-[#212325] px-2.5 py-2 text-sm text-white outline-none"
                      >
                        {[400, 600, 700, 800, 900].map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>,
                )}

              {selected &&
                section(
                  "layout",
                  "Layout",
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-sm font-semibold text-white">
                        {selected.name}
                      </span>
                      <div className="flex gap-1">
                        <button
                          className={`${btn} px-2.5! py-1.5! text-xs`}
                          title="Duplicate"
                          aria-label="Duplicate"
                          onClick={() => duplicate(selected.id)}
                        >
                          ⧉
                        </button>
                        <button
                          className={`${btn} px-2.5! py-1.5! text-xs`}
                          title="Bring forward"
                          aria-label="Bring forward"
                          onClick={() => reorder(selected.id, 1)}
                        >
                          ↑
                        </button>
                        <button
                          className={`${btn} px-2.5! py-1.5! text-xs`}
                          title="Send backward"
                          aria-label="Send backward"
                          onClick={() => reorder(selected.id, -1)}
                        >
                          ↓
                        </button>
                        <button
                          className={`${btn} px-2.5! py-1.5! text-xs hover:text-rose-300`}
                          title="Delete"
                          aria-label="Delete"
                          onClick={() => deleteElement(selected.id)}
                        >
                          🗑
                        </button>
                      </div>
                    </div>
                    {selected.type !== "path" && (
                      <div className="grid grid-cols-2 gap-2">
                        {numField("W", selected.w, 4, 4000, 1, (v) =>
                          updateEl(selected.id, { w: v }),
                        )}
                        {numField("H", selected.h, 4, 4000, 1, (v) =>
                          updateEl(selected.id, { h: v }),
                        )}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      {numField(
                        "X",
                        selected.x - selected.w / 2,
                        -4000,
                        4000,
                        1,
                        (v) => updateEl(selected.id, { x: v + selected.w / 2 }),
                      )}
                      {numField(
                        "Y",
                        selected.y - selected.h / 2,
                        -4000,
                        4000,
                        1,
                        (v) => updateEl(selected.id, { y: v + selected.h / 2 }),
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {numField("∠", selected.rotation, -180, 180, 1, (v) =>
                        updateEl(selected.id, { rotation: v }),
                      )}
                      {selected.type === "rect" ||
                      selected.type === "roundedRect"
                        ? numField("⌒", selected.radius, 0, 400, 1, (v) =>
                            updateEl(selected.id, { radius: v }),
                          )
                        : numField(
                            "%",
                            Math.round(selected.opacity * 100),
                            5,
                            100,
                            5,
                            (v) => updateEl(selected.id, { opacity: v / 100 }),
                          )}
                    </div>
                    <div className="grid grid-cols-6 gap-1" aria-label="Align">
                      {(
                        [
                          ["left", "⇤", "Align left"],
                          ["center", "⇹", "Align center"],
                          ["right", "⇥", "Align right"],
                          ["top", "⤒", "Align top"],
                          ["middle", "⇕", "Align middle"],
                          ["bottom", "⤓", "Align bottom"],
                        ] as const
                      ).map(([mode, glyph, label]) => (
                        <button
                          key={mode}
                          title={label}
                          aria-label={label}
                          onClick={() => alignSelected(mode)}
                          className="grid h-8 place-items-center rounded-md bg-[#212325] text-sm text-slate-300 transition hover:bg-[#2d3434] hover:text-[#00d9c0]"
                        >
                          {glyph}
                        </button>
                      ))}
                    </div>
                  </div>,
                )}

              {selected && (
                <>
                  {section(
                    "constraints",
                    "Constraints",
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={selected.constraintH ?? "left"}
                          aria-label="Horizontal constraint"
                          onChange={(e) => {
                            const v = e.target.value as
                              | "left"
                              | "center"
                              | "right";
                            updateEl(selected.id, { constraintH: v }, true);
                            alignSelected(v);
                          }}
                          className="rounded-md bg-[#212325] px-2.5 py-2 text-sm capitalize text-white outline-none"
                        >
                          {["left", "center", "right"].map((v) => (
                            <option key={v} value={v}>
                              {v[0].toUpperCase() + v.slice(1)}
                            </option>
                          ))}
                        </select>
                        <select
                          value={selected.constraintV ?? "top"}
                          aria-label="Vertical constraint"
                          onChange={(e) => {
                            const v = e.target.value as
                              | "top"
                              | "middle"
                              | "bottom";
                            updateEl(selected.id, { constraintV: v }, true);
                            alignSelected(v);
                          }}
                          className="rounded-md bg-[#212325] px-2.5 py-2 text-sm capitalize text-white outline-none"
                        >
                          {["top", "middle", "bottom"].map((v) => (
                            <option key={v} value={v}>
                              {v[0].toUpperCase() + v.slice(1)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        Anchor inside its board — choosing a side aligns the
                        element there.
                      </p>
                    </div>,
                  )}
                  {section(
                    "fill",
                    "Fill",
                    <div>
                      {colorRow(
                        "Fill",
                        selected.fill,
                        (v) => updateEl(selected.id, { fill: v }),
                        true,
                        (selected.fillOpacity ?? 1) * 100,
                        (v) => updateEl(selected.id, { fillOpacity: v / 100 }),
                      )}
                    </div>,
                  )}
                  {section(
                    "stroke",
                    "Stroke",
                    <div className="space-y-3">
                      {colorRow(
                        "Stroke",
                        selected.stroke,
                        (v) => updateEl(selected.id, { stroke: v }),
                        true,
                        (selected.strokeOpacity ?? 1) * 100,
                        (v) =>
                          updateEl(selected.id, { strokeOpacity: v / 100 }),
                      )}
                      {slider(
                        "Stroke width",
                        selected.strokeWidth,
                        0,
                        80,
                        0.5,
                        (v) => updateEl(selected.id, { strokeWidth: v }),
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[11px] font-medium text-slate-400">
                          Cap
                          <select
                            value={selected.strokeCap ?? "round"}
                            aria-label="Stroke cap"
                            onChange={(e) =>
                              updateEl(
                                selected.id,
                                {
                                  strokeCap: e.target.value as
                                    | "butt" | "round" | "square",
                                },
                                true,
                              )
                            }
                            className="mt-1 w-full rounded-md bg-[#212325] px-2.5 py-2 text-sm capitalize text-white outline-none"
                          >
                            {["butt", "round", "square"].map((v) => (
                              <option key={v} value={v}>
                                {v[0].toUpperCase() + v.slice(1)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-[11px] font-medium text-slate-400">
                          Join
                          <select
                            value={selected.strokeJoin ?? "round"}
                            aria-label="Stroke join"
                            onChange={(e) =>
                              updateEl(
                                selected.id,
                                {
                                  strokeJoin: e.target.value as
                                    | "miter" | "round" | "bevel",
                                },
                                true,
                              )
                            }
                            className="mt-1 w-full rounded-md bg-[#212325] px-2.5 py-2 text-sm capitalize text-white outline-none"
                          >
                            {["miter", "round", "bevel"].map((v) => (
                              <option key={v} value={v}>
                                {v[0].toUpperCase() + v.slice(1)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <button
                        className={`${btn} w-full`}
                        title="Convert stroke into a filled vector shape"
                        disabled={
                          selected.stroke === "none" &&
                          !(selected.type === "line" && selected.fill !== "none")
                        }
                        onClick={applyOutlineStroke}
                      >
                        Outline stroke
                      </button>
                    </div>,
                  )}
                  {section(
                    "shadow",
                    "Shadow",
                    <div className="space-y-3">
                      <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
                        <input
                          type="checkbox"
                          checked={!!selected.shadow}
                          aria-label="Enable shadow"
                          onChange={(e) =>
                            updateEl(
                              selected.id,
                              e.target.checked
                                ? {
                                    shadow: true,
                                    shadowX: selected.shadowX ?? 0,
                                    shadowY: selected.shadowY ?? 4,
                                    shadowBlur: selected.shadowBlur ?? 12,
                                    shadowColor:
                                      selected.shadowColor ?? "#000000",
                                    shadowOpacity: selected.shadowOpacity ?? 35,
                                  }
                                : { shadow: false },
                              true,
                            )
                          }
                          className="h-4 w-4 accent-teal-300"
                        />
                        Drop shadow
                      </label>
                      {selected.shadow && (
                        <>
                          {colorRow(
                            "Shadow",
                            selected.shadowColor ?? "#000000",
                            (v) => updateEl(selected.id, { shadowColor: v }),
                            false,
                            selected.shadowOpacity ?? 35,
                            (v) => updateEl(selected.id, { shadowOpacity: v }),
                          )}
                          <div className="grid grid-cols-2 gap-2">
                            {numField(
                              "X",
                              selected.shadowX ?? 0,
                              -100,
                              100,
                              1,
                              (v) => updateEl(selected.id, { shadowX: v }),
                            )}
                            {numField(
                              "Y",
                              selected.shadowY ?? 4,
                              -100,
                              100,
                              1,
                              (v) => updateEl(selected.id, { shadowY: v }),
                            )}
                          </div>
                          {slider(
                            "Shadow blur",
                            selected.shadowBlur ?? 12,
                            0,
                            60,
                            1,
                            (v) => updateEl(selected.id, { shadowBlur: v }),
                          )}
                        </>
                      )}
                    </div>,
                  )}
                  {section(
                    "blur",
                    "Blur",
                    <div>
                      {slider("Blur", selected.blur ?? 0, 0, 20, 0.5, (v) =>
                        updateEl(selected.id, { blur: v }),
                      )}
                    </div>,
                  )}
                  {section(
                    "export",
                    "Export",
                    <div className="grid grid-cols-2 gap-2">
                      <button className={btn} onClick={exportSvg}>
                        ⬇ SVG
                      </button>
                      <button className={btn} onClick={exportPng}>
                        ⬇ PNG
                      </button>
                    </div>,
                  )}
                </>
              )}
            </>
          )}

          {rightTab === "preview" &&
            section(
              "preview",
              "Small-size check",
              <>
                <div className="flex items-end gap-5">
                  {[16, 24, 32, 48].map((s) => (
                    <span
                      key={s}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <span
                        className={`block overflow-hidden rounded ${checker}`}
                        style={{ width: s, height: s }}
                        dangerouslySetInnerHTML={{
                          __html: previewSvg.replace(
                            'width="96" height="96"',
                            `width="${s}" height="${s}"`,
                          ),
                        }}
                      />
                      <span className="text-[10px] text-slate-500">{s}px</span>
                    </span>
                  ))}
                </div>
                <div className="mt-6">
                  {secHeader("templates", "Templates")}
                </div>
                {collapse(
                  "templates",
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => loadTemplate(t.design)}
                        title={t.label}
                        className="group rounded-lg bg-[#212325] p-1.5 transition hover:ring-1 hover:ring-teal-300/60"
                      >
                        <span
                          className={`block aspect-square w-full overflow-hidden rounded ${checker}`}
                          dangerouslySetInnerHTML={{
                            __html: designToSvg(t.design, 64),
                          }}
                        />
                        <span className="mt-1 block truncate text-[10px] font-medium text-slate-400 group-hover:text-white">
                          {t.label}
                        </span>
                      </button>
                    ))}
                  </div>,
                )}
              </>,
            )}

          {rightTab === "export" &&
            section(
              "exportSave",
              "Export & save",
              <>
                <label className="block text-xs font-medium text-slate-400">
                  Icon name
                  <input
                    value={iconName}
                    onChange={(e) => setIconName(e.target.value)}
                    placeholder="my-icon"
                    className="mt-1 w-full rounded-md bg-[#212325] px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-teal-300/50"
                  />
                </label>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    className={`${btn} border-teal-300/40! bg-teal-300/15! font-semibold text-white`}
                    onClick={exportSvg}
                  >
                    ⬇ SVG
                  </button>
                  <button
                    className={`${btn} border-teal-300/30! bg-teal-300/10! font-semibold text-white`}
                    onClick={exportPng}
                  >
                    ⬇ PNG 512
                  </button>
                  <button
                    className={btn}
                    onClick={async () =>
                      flash(
                        (await copyText(normalizedToSvg(exportDesign())))
                          ? "SVG code copied"
                          : "Copy failed",
                      )
                    }
                  >
                    Copy SVG
                  </button>
                  <button
                    className={btn}
                    onClick={async () =>
                      flash(
                        (await copyText(
                          normalizedToJsx(
                            exportDesign(),
                            toComponentName(iconName),
                          ),
                        ))
                          ? "React component copied"
                          : "Copy failed",
                      )
                    }
                  >
                    Copy JSX
                  </button>
                </div>
                <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={includeImages}
                    aria-label="Include imported images in export"
                    onChange={(e) => setIncludeImages(e.target.checked)}
                    className="h-4 w-4 accent-teal-300"
                  />
                  Include imported images
                </label>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Off = imported images are tracing references only and stay out
                  of the exported icon.
                </p>
                <button className={`${btn} mt-2 w-full`} onClick={saveDesign}>
                  💾 Save design (this browser)
                </button>
                <button
                  className="mt-2 w-full rounded-md bg-[#00d9c0] px-4 py-2.5 text-sm font-bold text-[#06231e] transition hover:bg-teal-300 disabled:opacity-50"
                  disabled={
                    !design.elements.some(
                      (e) => e.type !== "image" && !e.hidden,
                    )
                  }
                  onClick={() => setShowPublish(true)}
                >
                  🌍 Publish to Community
                </button>
                <button
                  className={`${btn} mt-2 w-full hover:text-rose-300`}
                  onClick={clearCanvas}
                >
                  🗑 Clear canvas
                </button>
              </>,
            )}
        </aside>
      </div>
      {dialog && (
        <div
          className="fixed inset-0 z-70 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          role="presentation"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setDialog(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={dialog.title}
            className="w-full max-w-sm rounded-xl border border-white/10 bg-[#1e1e21] p-5 shadow-2xl shadow-black/70"
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.stopPropagation();
                setDialog(null);
              } else if (e.key === "Enter") {
                e.preventDefault();
                const fn = dialog.onConfirm;
                setDialog(null);
                fn(dialogValue);
              }
            }}
          >
            <h2 className="text-[15px] font-bold text-white">{dialog.title}</h2>
            {dialog.message && (
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {dialog.message}
              </p>
            )}
            {dialog.inputLabel && (
              <label className="mt-4 block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {dialog.inputLabel}
                </span>
                <input
                  autoFocus
                  value={dialogValue}
                  onChange={(e) => setDialogValue(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  className="w-full rounded-lg border border-white/10 bg-[#121214] px-3 py-2 text-sm text-white outline-none transition focus:border-[#00d9c0]/70"
                />
              </label>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setDialog(null)}
                className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                autoFocus={!dialog.inputLabel}
                onClick={() => {
                  const fn = dialog.onConfirm;
                  setDialog(null);
                  fn(dialogValue);
                }}
                className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
                  dialog.danger
                    ? "bg-rose-500 text-white hover:bg-rose-400"
                    : "bg-[#00d9c0] text-[#06231e] hover:bg-[#2ee6cf]"
                }`}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
      {showPublish && (
        <PublishDialog
          design={publishDesign()}
          defaultTitle={iconName}
          returnTo="/create"
          onClose={() => setShowPublish(false)}
        />
      )}
    </div>
  );
}
