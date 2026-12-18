import polygonClipping from "polygon-clipping";

export type ShapeType =
  | "circle" | "ellipse" | "rect" | "roundedRect" | "triangle" | "line"
  | "star" | "heart" | "hexagon" | "diamond" | "arrow" | "text" | "path" | "image";

export interface IconElement {
  id: string;
  type: ShapeType;
  name: string;
  x: number; // center, 0-100 artboard
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number; // 0-1, whole-element opacity
  fill: string; // hex or "none"
  fillOpacity?: number; // 0-1, fill only (default 1)
  stroke: string; // hex or "none"
  strokeOpacity?: number; // 0-1, stroke only (default 1)
  strokeWidth: number;
  radius: number; // corner radius for rect shapes
  text?: string;
  fontSize?: number;
  fontWeight?: number;
  points?: { x: number; y: number }[]; // path points relative to center
  src?: string; // image element: data URL (imported reference)
  strokeCap?: "butt" | "round" | "square";
  strokeJoin?: "miter" | "round" | "bevel";
  d?: string; // boolean/outline result: SVG path (M/L/Z, evenodd), relative to center
  locked?: boolean; // locked layers ignore canvas clicks/drag (tracing)
  hidden?: boolean;
}

export interface Design {
  elements: IconElement[];
  background: string; // hex or "transparent"
  backgroundOpacity?: number; // 0-1 (default 1)
}

export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

const BASE: Omit<IconElement, "id" | "type" | "name"> = {
  x: 50, y: 50, w: 56, h: 56, rotation: 0, opacity: 1,
  fill: "#d946ef", stroke: "none", strokeWidth: 3, radius: 10,
};

export function makeElement(type: ShapeType, patch: Partial<IconElement> = {}): IconElement {
  const names: Record<ShapeType, string> = {
    circle: "Circle", ellipse: "Ellipse", rect: "Rectangle", roundedRect: "Rounded rectangle",
    triangle: "Triangle", line: "Line", star: "Star", heart: "Heart",
    hexagon: "Hexagon", diamond: "Diamond", arrow: "Arrow", text: "Text", path: "Drawing", image: "Image",
  };
  const el: IconElement = { ...BASE, id: uid(), type, name: names[type], ...patch };
  if (type === "ellipse") el.h = patch.h ?? 38;
  if (type === "line") { el.h = patch.h ?? 4; el.fill = patch.fill ?? "none"; el.stroke = patch.stroke ?? "#22d3ee"; el.strokeWidth = patch.strokeWidth ?? 6; }
  if (type === "text") { el.text = patch.text ?? "N"; el.fontSize = patch.fontSize ?? 52; el.fontWeight = patch.fontWeight ?? 800; el.fill = patch.fill ?? "#ffffff"; el.w = patch.w ?? 60; el.h = patch.h ?? 60; }
  if (type === "path") { el.fill = patch.fill ?? "none"; el.stroke = patch.stroke ?? "#ffffff"; el.strokeWidth = patch.strokeWidth ?? 5; }
  return el;
}

const r = (n: number) => Math.round(n * 100) / 100;

function polygonPoints(el: IconElement, pts: [number, number][]): string {
  return pts.map(([px, py]) => `${r(px * el.w)},${r(py * el.h)}`).join(" ");
}

function starPoints(el: IconElement): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? 0.5 : 0.21;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${r(Math.cos(a) * rad * el.w)},${r(Math.sin(a) * rad * el.h)}`);
  }
  return pts.join(" ");
}

function heartPath(el: IconElement): string {
  const w = el.w / 2, h = el.h / 2;
  return [
    `M 0 ${r(h * 0.85)}`,
    `C ${r(-w * 1.15)} ${r(h * 0.1)} ${r(-w * 0.95)} ${r(-h * 0.95)} 0 ${r(-h * 0.35)}`,
    `C ${r(w * 0.95)} ${r(-h * 0.95)} ${r(w * 1.15)} ${r(h * 0.1)} 0 ${r(h * 0.85)} Z`,
  ].join(" ");
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Inner SVG markup for one element, centered on 0,0 (transform applied by caller). */
export function elementInnerSvg(el: IconElement): string {
  const fo = el.fillOpacity ?? 1;
  const so = el.strokeOpacity ?? 1;
  const paint = `fill="${el.fill}"${fo < 1 ? ` fill-opacity="${r(fo)}"` : ""} stroke="${el.stroke}"${so < 1 ? ` stroke-opacity="${r(so)}"` : ""} stroke-width="${el.strokeWidth}" stroke-linejoin="${el.strokeJoin ?? "round"}" stroke-linecap="${el.strokeCap ?? "round"}"`;
  const w2 = r(el.w / 2), h2 = r(el.h / 2);
  switch (el.type) {
    case "circle":
    case "ellipse":
      return `<ellipse cx="0" cy="0" rx="${w2}" ry="${h2}" ${paint}/>`;
    case "rect":
      return `<rect x="${-w2}" y="${-h2}" width="${el.w}" height="${el.h}" rx="${Math.min(el.radius, w2, h2)}" ${paint}/>`;
    case "roundedRect":
      return `<rect x="${-w2}" y="${-h2}" width="${el.w}" height="${el.h}" rx="${Math.min(Math.max(el.radius, 14), w2, h2)}" ${paint}/>`;
    case "triangle":
      return `<polygon points="${polygonPoints(el, [[0, -0.5], [0.5, 0.5], [-0.5, 0.5]])}" ${paint}/>`;
    case "line":
      return `<line x1="${-w2}" y1="0" x2="${w2}" y2="0" fill="none" stroke="${el.stroke === "none" ? el.fill : el.stroke}"${so < 1 ? ` stroke-opacity="${r(so)}"` : ""} stroke-width="${el.strokeWidth}" stroke-linecap="${el.strokeCap ?? "round"}"/>`;
    case "star":
      return `<polygon points="${starPoints(el)}" ${paint}/>`;
    case "heart":
      return `<path d="${heartPath(el)}" ${paint}/>`;
    case "hexagon":
      return `<polygon points="${polygonPoints(el, [[0.5, 0], [0.25, 0.433], [-0.25, 0.433], [-0.5, 0], [-0.25, -0.433], [0.25, -0.433]])}" ${paint}/>`;
    case "diamond":
      return `<polygon points="${polygonPoints(el, [[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]])}" ${paint}/>`;
    case "arrow":
      return `<polygon points="${polygonPoints(el, [[-0.5, -0.18], [0.12, -0.18], [0.12, -0.5], [0.5, 0], [0.12, 0.5], [0.12, 0.18], [-0.5, 0.18]])}" ${paint}/>`;
    case "text":
      return `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-size="${el.fontSize ?? 52}" font-weight="${el.fontWeight ?? 800}" fill="${el.fill}"${fo < 1 ? ` fill-opacity="${r(fo)}"` : ""} stroke="${el.stroke}"${so < 1 ? ` stroke-opacity="${r(so)}"` : ""} stroke-width="${el.stroke === "none" ? 0 : el.strokeWidth}">${esc(el.text ?? "")}</text>`;
    case "image":
      return `<image href="${esc(el.src ?? "")}" x="${-w2}" y="${-h2}" width="${el.w}" height="${el.h}" preserveAspectRatio="none"${fo < 1 ? ` opacity="${r(fo)}"` : ""}/>`;
    case "path": {
      if (el.d)
        return `<path d="${el.d}" fill-rule="evenodd" fill="${el.fill}"${fo < 1 ? ` fill-opacity="${r(fo)}"` : ""} stroke="${el.stroke}"${so < 1 ? ` stroke-opacity="${r(so)}"` : ""} stroke-width="${el.stroke === "none" ? 0 : el.strokeWidth}" stroke-linejoin="${el.strokeJoin ?? "round"}" stroke-linecap="${el.strokeCap ?? "round"}"/>`;
      const pts = (el.points ?? []).map((p) => `${r(p.x)},${r(p.y)}`).join(" ");
      return `<polyline points="${pts}" fill="${el.fill}"${fo < 1 ? ` fill-opacity="${r(fo)}"` : ""} stroke="${el.stroke}"${so < 1 ? ` stroke-opacity="${r(so)}"` : ""} stroke-width="${el.strokeWidth}" stroke-linejoin="${el.strokeJoin ?? "round"}" stroke-linecap="${el.strokeCap ?? "round"}"/>`;
    }
  }
}

export function elementSvg(el: IconElement): string {
  return `<g transform="translate(${r(el.x)} ${r(el.y)}) rotate(${el.rotation})" opacity="${el.opacity}">${elementInnerSvg(el)}</g>`;
}

export function designToSvg(design: Design, size = 512): string {
  const bg =
    design.background !== "transparent"
      ? `<rect width="100" height="100" fill="${design.background}"${(design.backgroundOpacity ?? 1) < 1 ? ` fill-opacity="${r(design.backgroundOpacity ?? 1)}"` : ""}/>`
      : "";
  const body = design.elements.filter((e) => !e.hidden).map(elementSvg).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${bg}${body}</svg>`;
}

export function designToJsx(design: Design, componentName: string): string {
  const inner = designToSvg(design)
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>$/, "")
    .replace(/fill-opacity=/g, "fillOpacity=")
    .replace(/stroke-opacity=/g, "strokeOpacity=")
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

export function toComponentName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9 ]/g, " ").split(/\s+/).filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  const base = cleaned || "MyIcon";
  return /^[0-9]/.test(base) ? `Icon${base}` : base.endsWith("Icon") ? base : `${base}Icon`;
}

export function toFileName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-icon";
}

export interface Template { id: string; label: string; design: Design; }

export const TEMPLATES: Template[] = [
  {
    id: "app-letter", label: "App icon + letter",
    design: {
      background: "transparent",
      elements: [
        makeElement("roundedRect", { w: 88, h: 88, radius: 22, fill: "#7c3aed" }),
        makeElement("text", { text: "N", fontSize: 56, fill: "#ffffff" }),
      ],
    },
  },
  {
    id: "heart-badge", label: "Heart badge",
    design: {
      background: "transparent",
      elements: [
        makeElement("circle", { w: 90, h: 90, fill: "#e11d48" }),
        makeElement("heart", { w: 52, h: 52, y: 52, fill: "#ffffff" }),
      ],
    },
  },
  {
    id: "star-badge", label: "Star badge",
    design: {
      background: "transparent",
      elements: [
        makeElement("hexagon", { w: 90, h: 90, fill: "#0f2547", stroke: "#facc15", strokeWidth: 3 }),
        makeElement("star", { w: 54, h: 54, fill: "#facc15" }),
      ],
    },
  },
  {
    id: "ring-arrow", label: "Ring + arrow",
    design: {
      background: "transparent",
      elements: [
        makeElement("circle", { w: 86, h: 86, fill: "none", stroke: "#22d3ee", strokeWidth: 7 }),
        makeElement("arrow", { w: 52, h: 52, fill: "#22d3ee" }),
      ],
    },
  },
  {
    id: "sun", label: "Sun",
    design: {
      background: "#0a1931",
      elements: [
        makeElement("star", { w: 84, h: 84, fill: "#f59e0b" }),
        makeElement("circle", { w: 44, h: 44, fill: "#facc15" }),
      ],
    },
  },
];

/* ── Boolean / outline-stroke geometry ───────────────────────────────
   Shapes are flattened to polygons (canvas coords, rotation applied),
   clipped with polygon-clipping, and stored back as an evenodd path
   (`d`, relative to the element center) so holes survive export. */
export type Pt = [number, number];
type Ring = Pt[];
type MultiPoly = Ring[][];

const rotPt = (el: IconElement, x: number, y: number): Pt => {
  const a = ((el.rotation || 0) * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [el.x + x * c - y * s, el.y + x * s + y * c];
};
const localRing = (el: IconElement, pts: Pt[]): Ring =>
  pts.map(([x, y]) => rotPt(el, x, y));

function roundedRectRing(el: IconElement, rad: number): Pt[] {
  const w2 = el.w / 2, h2 = el.h / 2;
  const rr = Math.max(0, Math.min(rad, w2, h2));
  if (rr < 0.5)
    return [[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]];
  const pts: Pt[] = [];
  const corners: [number, number, number][] = [
    [w2 - rr, -h2 + rr, -90], [w2 - rr, h2 - rr, 0],
    [-w2 + rr, h2 - rr, 90], [-w2 + rr, -h2 + rr, 180],
  ];
  for (const [cx, cy, start] of corners)
    for (let i = 0; i <= 6; i++) {
      const a = ((start + i * 15) * Math.PI) / 180;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  return pts;
}
function heartRing(el: IconElement): Pt[] {
  const w = el.w / 2, h = el.h / 2;
  const cubic = (p0: Pt, p1: Pt, p2: Pt, p3: Pt): Pt[] => {
    const out: Pt[] = [];
    for (let i = 1; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      out.push([
        u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
        u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1],
      ]);
    }
    return out;
  };
  return [
    [0, h * 0.85],
    ...cubic([0, h * 0.85], [-w * 1.15, h * 0.1], [-w * 0.95, -h * 0.95], [0, -h * 0.35]),
    ...cubic([0, -h * 0.35], [w * 0.95, -h * 0.95], [w * 1.15, h * 0.1], [0, h * 0.85]),
  ];
}
/** Parse our own generated M/L/Z path (relative to center) back to rings. */
function parsePathRings(el: IconElement): MultiPoly {
  const rings: Ring[] = [];
  for (const sub of (el.d ?? "").split("M").filter(Boolean)) {
    const nums = sub.replace(/Z/gi, "").split(/[L,\s]+/).filter(Boolean).map(Number);
    const ring: Ring = [];
    for (let i = 0; i + 1 < nums.length; i += 2)
      ring.push(rotPt(el, nums[i], nums[i + 1]));
    if (ring.length > 2) rings.push(ring);
  }
  return rings.length ? [rings] : [];
}
/** Stroke strip around an open polyline (canvas coords). */
export function strokeStrip(
  pts: Pt[], width: number, cap: "butt" | "round" | "square" = "round",
): Ring {
  if (pts.length < 2) return [];
  const half = width / 2;
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
    let dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    left.push([pts[i][0] - dy * half, pts[i][1] + dx * half]);
    right.push([pts[i][0] + dy * half, pts[i][1] - dx * half]);
  }
  const capPts = (center: Pt, from: Pt, to: Pt, dirSign: number): Pt[] => {
    if (cap === "butt") return [];
    const a0 = Math.atan2(from[1] - center[1], from[0] - center[0]);
    let a1 = Math.atan2(to[1] - center[1], to[0] - center[0]);
    if (dirSign > 0) { while (a1 < a0) a1 += Math.PI * 2; }
    else { while (a1 > a0) a1 -= Math.PI * 2; }
    if (cap === "square") {
      const mid = (a0 + a1) / 2;
      return [[center[0] + Math.cos(mid) * half * Math.SQRT2, center[1] + Math.sin(mid) * half * Math.SQRT2]];
    }
    const out: Pt[] = [];
    for (let i = 1; i < 8; i++) {
      const a = a0 + ((a1 - a0) * i) / 8;
      out.push([center[0] + Math.cos(a) * half, center[1] + Math.sin(a) * half]);
    }
    return out;
  };
  const end = pts[pts.length - 1], start = pts[0];
  return [
    ...left,
    ...capPts(end, left[left.length - 1], right[right.length - 1], 1),
    ...[...right].reverse(),
    ...capPts(start, right[0], left[0], 1),
  ];
}
/** Element -> MultiPolygon in canvas coords, or null (text/image). */
export function elementMultiPoly(el: IconElement): MultiPoly | null {
  const w2 = el.w / 2, h2 = el.h / 2;
  const poly = (pts: [number, number][]) =>
    [[localRing(el, pts.map(([px, py]) => [px * el.w, py * el.h] as Pt))]];
  switch (el.type) {
    case "text": case "image": return null;
    case "circle": case "ellipse": {
      const pts: Pt[] = [];
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        pts.push([Math.cos(a) * w2, Math.sin(a) * h2]);
      }
      return [[localRing(el, pts)]];
    }
    case "rect": return [[localRing(el, roundedRectRing(el, el.radius))]];
    case "roundedRect":
      return [[localRing(el, roundedRectRing(el, Math.max(el.radius, 14)))]];
    case "triangle": return poly([[0, -0.5], [0.5, 0.5], [-0.5, 0.5]]);
    case "hexagon":
      return poly([[0.5, 0], [0.25, 0.433], [-0.25, 0.433], [-0.5, 0], [-0.25, -0.433], [0.25, -0.433]]);
    case "diamond": return poly([[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]]);
    case "arrow":
      return poly([[-0.5, -0.18], [0.12, -0.18], [0.12, -0.5], [0.5, 0], [0.12, 0.5], [0.12, 0.18], [-0.5, 0.18]]);
    case "star": {
      const pts: Pt[] = [];
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 0.5 : 0.21;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        pts.push([Math.cos(a) * rad * el.w, Math.sin(a) * rad * el.h]);
      }
      return [[localRing(el, pts)]];
    }
    case "heart": return [[localRing(el, heartRing(el))]];
    case "line": {
      const strip = strokeStrip(
        [rotPt(el, -w2, 0), rotPt(el, w2, 0)],
        Math.max(1, el.strokeWidth), el.strokeCap ?? "round",
      );
      return strip.length ? [[strip]] : null;
    }
    case "path": {
      if (el.d) return parsePathRings(el);
      const pts = (el.points ?? []).map((p) => rotPt(el, p.x, p.y));
      if (pts.length < 2) return null;
      if (el.fill !== "none") return [[pts]];
      const strip = strokeStrip(pts, Math.max(1, el.strokeWidth), el.strokeCap ?? "round");
      return strip.length ? [[strip]] : null;
    }
  }
}
const ringArea = (ring: Ring) => {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
};
/** Offset a simple ring outward (dist>0) / inward (dist<0), miter joins. */
export function offsetRing(ring: Ring, dist: number): Ring {
  const n = ring.length;
  if (n < 3) return ring;
  const sign = ringArea(ring) >= 0 ? 1 : -1;
  const out: Ring = [];
  for (let i = 0; i < n; i++) {
    const prev = ring[(i - 1 + n) % n], cur = ring[i], next = ring[(i + 1) % n];
    const edge = (a: Pt, b: Pt): Pt => {
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      // outward normal (depends on winding)
      return [sign * dy, -sign * dx];
    };
    const n1 = edge(prev, cur), n2 = edge(cur, next);
    let mx = n1[0] + n2[0], my = n1[1] + n2[1];
    const mlen = Math.hypot(mx, my);
    if (mlen < 0.01) { mx = n2[0]; my = n2[1]; }
    else { mx /= mlen; my /= mlen; }
    const cosHalf = Math.max(0.35, mx * n2[0] + my * n2[1]);
    const d = dist / cosHalf;
    out.push([cur[0] + mx * d, cur[1] + my * d]);
  }
  return out;
}
/** MultiPolygon (canvas coords) -> path element fields, or null if empty. */
export function multiPolyToPath(mp: MultiPoly): {
  x: number; y: number; w: number; h: number; d: string;
} | null {
  const rings = mp.flat().filter((ring) => ring.length > 2 && Math.abs(ringArea(ring)) > 0.01);
  if (!rings.length) return null;
  const xs = rings.flat().map((p) => p[0]), ys = rings.flat().map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const d = rings
    .map((ring) =>
      ring.map(([x, y], i) => `${i === 0 ? "M" : "L"}${r(x - cx)},${r(y - cy)}`).join(" ") + " Z",
    )
    .join(" ");
  return { x: cx, y: cy, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY), d };
}
export type BooleanOp = "union" | "subtract" | "intersect" | "exclude";
/** Boolean over elements in selection order (subtract: first minus rest). */
export function booleanElements(els: IconElement[], op: BooleanOp): MultiPoly | null {
  const polys = els.map(elementMultiPoly);
  if (polys.some((p) => !p) || polys.length < 2) return null;
  const [first, ...rest] = polys as MultiPoly[];
  try {
    switch (op) {
      case "union": return polygonClipping.union(first, ...rest) as MultiPoly;
      case "intersect": return polygonClipping.intersection(first, ...rest) as MultiPoly;
      case "exclude": return polygonClipping.xor(first, ...rest) as MultiPoly;
      case "subtract": return polygonClipping.difference(first, ...rest) as MultiPoly;
    }
  } catch {
    return null;
  }
}
/**
 * Outline stroke -> MultiPolygon ring/strip in canvas coords.
 * Line/pen: stroke strip. Closed shape: outer offset minus inner offset
 * (evenodd ring). Returns null when there is no stroke to outline.
 */
export function outlineStrokePoly(el: IconElement): MultiPoly | null {
  const sw = el.strokeWidth;
  if (!sw || sw <= 0) return null;
  if (el.type === "line") {
    if (el.stroke === "none" && el.fill === "none") return null;
    return elementMultiPoly(el);
  }
  if (el.type === "path" && !el.d) {
    if (el.stroke === "none") return null;
    const pts = (el.points ?? []).map((p) => rotPt(el, p.x, p.y));
    const strip = strokeStrip(pts, sw, el.strokeCap ?? "round");
    return strip.length ? [[strip]] : null;
  }
  if (el.stroke === "none") return null;
  const base = elementMultiPoly(el);
  if (!base) return null;
  const rings: Ring[] = [];
  for (const poly of base) {
    const outer = offsetRing(poly[0], sw / 2);
    const inner = offsetRing(poly[0], -sw / 2);
    rings.push(outer);
    if (Math.abs(ringArea(inner)) > 0.01) rings.push(inner);
    // existing holes: stroke around them too
    for (const hole of poly.slice(1)) {
      rings.push(offsetRing(hole, sw / 2));
      const hi = offsetRing(hole, -sw / 2);
      if (Math.abs(ringArea(hi)) > 0.01) rings.push(hi);
    }
  }
  return [rings];
}
