import { NextRequest, NextResponse } from "next/server";
import { ICONIFY_API, parseIconId, type IconResult } from "@/lib/iconify";

/**
 * Proxy Iconify search:
 * GET /api/search?q=home&prefix=mdi            (single library, optional)
 * GET /api/search?q=home&prefixes=mdi,tabler   (batch of libraries)
 * GET /api/search?q=home&start=64&limit=128    (pagination window)
 *
 * Iconify caps a search window at 128 results: it returns icons
 * [start, limit) of the matches, so limit is the window end (max 128).
 * Going beyond 128 is done client-side by searching library batches.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const q = (params.get("q") ?? "").trim();
  const prefix = (params.get("prefix") ?? "").trim();
  const prefixes = (params.get("prefixes") ?? "").trim();
  if (!q) return NextResponse.json({ icons: [], total: 0 });

  const start = Math.max(0, Math.min(127, Number(params.get("start")) || 0));
  const limit = Math.max(
    start + 1,
    Math.min(128, Number(params.get("limit")) || 128),
  );

  const url = new URL(`${ICONIFY_API}/search`);
  url.searchParams.set("query", q);
  url.searchParams.set("limit", String(limit));
  if (start > 0) url.searchParams.set("start", String(start));
  if (/^[a-z0-9-]+$/.test(prefix)) url.searchParams.set("prefix", prefix);
  if (/^[a-z0-9-]+(,[a-z0-9-]+)*$/.test(prefixes)) {
    url.searchParams.set("prefixes", prefixes);
  }

  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`Iconify search failed: ${res.status}`);
    const data = await res.json();
    const icons: IconResult[] = (data.icons ?? []).map((id: string) => {
      const { prefix: p, name } = parseIconId(id);
      return { id, prefix: p, name, collection: data.collections?.[p] };
    });
    return NextResponse.json({
      icons,
      total: data.total ?? icons.length,
      start,
      limit,
      // Iconify reports total == window size when more matches may exist.
      capped: (data.total ?? 0) >= 128,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not reach the icon service. Please try again." },
      { status: 502 },
    );
  }
}
