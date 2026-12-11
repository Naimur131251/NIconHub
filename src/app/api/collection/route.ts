import { NextRequest, NextResponse } from "next/server";
import { ICONIFY_API, type IconResult } from "@/lib/iconify";

/**
 * Browse one library with pagination:
 * GET /api/collection?prefix=mdi&start=240&limit=240
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const prefix = (params.get("prefix") ?? "").trim();
  if (!/^[a-z0-9-]+$/.test(prefix)) {
    return NextResponse.json({ error: "Invalid library prefix." }, { status: 400 });
  }
  const start = Math.max(0, Number(params.get("start")) || 0);
  const limit = Math.max(1, Math.min(480, Number(params.get("limit")) || 240));
  try {
    const [colRes, metaRes] = await Promise.all([
      fetch(`${ICONIFY_API}/collection?prefix=${prefix}`, {
        next: { revalidate: 86400 },
      }),
      fetch(`${ICONIFY_API}/collections`, { next: { revalidate: 86400 } }),
    ]);
    if (!colRes.ok) throw new Error(`Iconify collection failed: ${colRes.status}`);
    const col = await colRes.json();
    const allMeta = metaRes.ok ? await metaRes.json() : {};
    const meta = allMeta[prefix];
    if (!meta) {
      return NextResponse.json({ error: "Unknown library." }, { status: 404 });
    }

    const names: string[] = [
      ...(col.uncategorized ?? []),
      ...Object.values(col.categories ?? {}).flat(),
    ] as string[];
    const unique = [...new Set(names)];
    const icons: IconResult[] = unique
      .slice(start, start + limit)
      .map((name) => ({
        id: `${prefix}:${name}`,
        prefix,
        name,
        collection: meta,
      }));
    return NextResponse.json({
      icons,
      total: unique.length,
      start,
      limit,
      collection: meta,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not reach the icon service. Please try again." },
      { status: 502 },
    );
  }
}
