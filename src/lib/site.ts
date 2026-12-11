/** Canonical public URL of the site (no trailing slash). */
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  return "http://localhost:3000";
}

export const SITE_NAME = "NIconHub";
export const SITE_TAGLINE = "Every icon. One hub.";
export const SITE_DESCRIPTION =
  "Search icons from all major open icon libraries in one place. Preview, customize color and size, copy SVG or JSX, download PNG — with license and source for every icon. Create and publish your own icons too.";
