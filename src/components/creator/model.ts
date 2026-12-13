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
  const paint = `fill="${el.fill}"${fo < 1 ? ` fill-opacity="${r(fo)}"` : ""} stroke="${el.stroke}"${so < 1 ? ` stroke-opacity="${r(so)}"` : ""} stroke-width="${el.strokeWidth}" stroke-linejoin="round" stroke-linecap="round"`;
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
      return `<line x1="${-w2}" y1="0" x2="${w2}" y2="0" fill="none" stroke="${el.stroke === "none" ? el.fill : el.stroke}"${so < 1 ? ` stroke-opacity="${r(so)}"` : ""} stroke-width="${el.strokeWidth}" stroke-linecap="round"/>`;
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
      const pts = (el.points ?? []).map((p) => `${r(p.x)},${r(p.y)}`).join(" ");
      return `<polyline points="${pts}" fill="${el.fill}"${fo < 1 ? ` fill-opacity="${r(fo)}"` : ""} stroke="${el.stroke}"${so < 1 ? ` stroke-opacity="${r(so)}"` : ""} stroke-width="${el.strokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>`;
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
