import { NextRequest, NextResponse } from "next/server";
import { ICONIFY_API } from "@/lib/iconify";

/**
 * Raw SVG markup: GET /api/svg?icon=mdi:home&color=%23ff0000
 *
 * The libraries page requests hundreds of previews at once. Firing all of
 * them at Iconify simultaneously gets rate-limited / dropped (502s), so
 * upstream fetches go through a small concurrency queue and successful
 * SVGs are cached in memory for the life of the server process.
 */

/**
 * The npm package fetches this endpoint from other websites (including
 * localhost during development), so browsers need explicit CORS permission.
 * This is public, read-only icon data; no credentials are involved.
 */
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

const MAX_CONCURRENT = 8;
let active = 0;
const waiters: Array<() => void> = [];

async function acquire(): Promise<void> {
  if (active < MAX_CONCURRENT) {
    active++;
    return;
  }
  await new Promise<void>((resolve) => waiters.push(resolve));
  active++;
}

function release(): void {
  active--;
  const next = waiters.shift();
  if (next) next();
}

const cache = new Map<string, string>();

async function fetchSvg(url: URL): Promise<string> {
  const key = url.toString();
  const cached = cache.get(key);
  if (cached) return cached;

  await acquire();
  try {
    const hit = cache.get(key);
    if (hit) return hit;

    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, {
          next: { revalidate: 86400 },
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) throw new Error(`Iconify svg failed: ${res.status}`);
        const svg = await res.text();
        if (cache.size > 5000) cache.clear();
        cache.set(key, svg);
        return svg;
      } catch (err) {
        lastError = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  } finally {
    release();
  }
}

/**
 * Fallback source: the same icon data published on npm as
 * @iconify-json/{prefix}, served by jsDelivr CDN. Used when
 * api.iconify.design is unreachable from the server's network
 * (some ISPs/DNS block or throttle it, which showed up as mass 502s
 * while the CDN stayed reachable).
 */
interface IconifyJson {
  width?: number;
  height?: number;
  icons: Record<string, { body: string; width?: number; height?: number }>;
  aliases?: Record<string, { parent: string }>;
}

const jsonCache = new Map<string, Promise<IconifyJson>>();

function fetchIconSet(prefix: string): Promise<IconifyJson> {
  let pending = jsonCache.get(prefix);
  if (!pending) {
    pending = (async () => {
      const res = await fetch(
        `https://cdn.jsdelivr.net/npm/@iconify-json/${prefix}/icons.json`,
        { next: { revalidate: 86400 }, signal: AbortSignal.timeout(20000) },
      );
      if (!res.ok) throw new Error(`jsDelivr icon set failed: ${res.status}`);
      return (await res.json()) as IconifyJson;
    })();
    pending.catch(() => jsonCache.delete(prefix));
    jsonCache.set(prefix, pending);
  }
  return pending;
}

async function fetchSvgFromCdn(
  prefix: string,
  name: string,
  color: string,
): Promise<string> {
  const set = await fetchIconSet(prefix);
  const resolved = set.icons[name] ? name : set.aliases?.[name]?.parent;
  const icon = resolved ? set.icons[resolved] : undefined;
  if (!icon) throw new Error(`Icon ${prefix}:${name} not in CDN set`);
  const width = icon.width ?? set.width ?? 24;
  const height = icon.height ?? set.height ?? 24;
  const body = /^#[0-9a-fA-F]{6}$/.test(color)
    ? icon.body.replaceAll("currentColor", color)
    : icon.body;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
}

export async function GET(req: NextRequest) {
  const icon = req.nextUrl.searchParams.get("icon") ?? "";
  const color = req.nextUrl.searchParams.get("color") ?? "";
  const match = icon.match(/^([a-z0-9-]+):([a-z0-9-]+)$/);
  if (!match) {
    return NextResponse.json(
      { error: "Invalid icon id." },
      { status: 400, headers: CORS_HEADERS },
    );
  }
  const [, prefix, name] = match;
  const url = new URL(`${ICONIFY_API}/${prefix}/${name}.svg`);
  if (/^#[0-9a-fA-F]{6}$/.test(color)) url.searchParams.set("color", color);

  try {
    let svg: string;
    try {
      svg = await fetchSvg(url);
    } catch (err) {
      console.error(`[api/svg] Iconify failed for ${icon}, trying CDN:`, err);
      svg = await fetchSvgFromCdn(prefix, name, color);
    }
    return new NextResponse(svg, {
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch (err) {
    console.error(`[api/svg] Both sources failed for ${icon}:`, err);
    return NextResponse.json(
      { error: "Could not fetch this icon's SVG." },
      { status: 502, headers: CORS_HEADERS },
    );
  }
}