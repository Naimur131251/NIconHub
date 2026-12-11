export interface CollectionMeta {
  name: string;
  total?: number;
  author?: { name: string; url?: string };
  license?: { title: string; spdx?: string; url?: string };
  category?: string;
  samples?: string[];
  palette?: boolean;
}

export interface IconResult {
  /** Full Iconify id, e.g. "mdi:home" */
  id: string;
  prefix: string;
  name: string;
  collection?: CollectionMeta;
}

export const ICONIFY_API = "https://api.iconify.design";

export function parseIconId(id: string): { prefix: string; name: string } {
  const [prefix, ...rest] = id.split(":");
  return { prefix, name: rest.join(":") };
}

/**
 * SVG preview URL proxied through our own /api/svg route, tinted for the
 * dark UI. Proxying (instead of loading api.iconify.design directly in the
 * browser) keeps previews working even when a visitor's network, DNS, or
 * ad-blocker blocks the Iconify domain.
 */
export function iconSvgUrl(prefix: string, name: string, color = "#e2e8f0"): string {
  const params = new URLSearchParams({ icon: `${prefix}:${name}`, color });
  return `/api/svg?${params.toString()}`;
}

/** Direct Iconify SVG URL — for absolute contexts like OpenGraph images. */
export function iconifySvgUrl(prefix: string, name: string, color = "#e2e8f0"): string {
  return `${ICONIFY_API}/${prefix}/${name}.svg?color=${encodeURIComponent(color)}`;
}

/** Page for this icon on Iconify's icon-set browser (the "info / source" link). */
export function iconSourceUrl(prefix: string, name: string): string {
  return `https://icon-sets.iconify.design/${prefix}/${name}/`;
}

export interface LicenseBadge {
  label: string;
  tone: "free" | "attribution" | "other";
}

export function licenseBadge(meta?: CollectionMeta): LicenseBadge {
  const spdx = meta?.license?.spdx ?? "";
  const title = meta?.license?.title ?? "See license";
  if (["MIT", "Apache-2.0", "CC0-1.0", "ISC", "Unlicense", "BSD-3-Clause"].includes(spdx)) {
    return { label: `Free · ${title}`, tone: "free" };
  }
  if (spdx.startsWith("CC-BY")) {
    return { label: `Attribution required · ${title}`, tone: "attribution" };
  }
  return { label: title, tone: "other" };
}

export type IconStyle = "outline" | "filled" | "duotone" | "regular";

export function detectStyle(name: string): IconStyle {
  const n = name.toLowerCase();
  if (/(duotone|twotone|two-tone|duo)/.test(n)) return "duotone";
  if (/(outline|linear|line|broken|light|thin)/.test(n)) return "outline";
  if (/(filled|fill|solid|bold|sharp|round)/.test(n)) return "filled";
  return "regular";
}

export const POPULAR_SEARCHES = [
  "home",
  "user",
  "arrow",
  "heart",
  "settings",
  "download",
  "search",
  "cart",
  "star",
  "mail",
  "calendar",
  "camera",
];

/** Convert raw SVG markup into a small React component snippet. */
export function svgToJsx(svg: string, componentName: string): string {
  let body = svg
    .replace(/<\?xml[^>]*>/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();
  // camelCase hyphenated attributes (stroke-width -> strokeWidth, etc.)
  body = body.replace(/([a-zA-Z]+)-([a-zA-Z]+)=/g, (_m, a: string, b: string) =>
    a === "data" || a === "aria" ? `${a}-${b}=` : `${a}${b[0].toUpperCase()}${b.slice(1)}=`,
  );
  body = body
    .replace(/\bclass=/g, "className=")
    .replace(/\bxmlns:xlink=/g, "xmlnsXlink=")
    .replace(/\bxlink:href=/g, "xlinkHref=");
  // Make size controllable via props on the root <svg>
  body = body.replace(/<svg([^>]*)>/, (_m, attrs: string) => {
    const cleaned = attrs.replace(/\s(width|height)="[^"]*"/g, "");
    return `<svg${cleaned} width={size} height={size} {...props}>`;
  });
  const indented = body
    .split("\n")
    .map((line) => `    ${line.trim()}`)
    .filter((line) => line.trim().length > 0)
    .join("\n");
  return `export function ${componentName}({ size = 24, ...props }) {\n  return (\n${indented}\n  );\n}`;
}

export function toComponentName(prefix: string, name: string): string {
  const pascal = (s: string) =>
    s
      .split(/[^a-zA-Z0-9]+/)
      .filter(Boolean)
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join("");
  const base = `${pascal(name)}Icon`;
  return /^[0-9]/.test(base) ? `${pascal(prefix)}${base}` : base;
}
