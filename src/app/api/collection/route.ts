import { NextRequest, NextResponse } from "next/server";
import { ICONIFY_API, type IconResult } from "@/lib/iconify";

const BROWSE_LIMIT = 240;

/** Browse one library: GET /api/collection?prefix=mdi (first 240 icons + meta) */
export async function GET(req: NextRequest) {
  const prefix = (req.nextUrl.searchParams.get("prefix") ?? "").trim();
  if (!/^[a-z0-9-]+$/.test(prefix)) {
    return NextResponse.json({ error: "Invalid library prefix." }, { status: 400 });
  }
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

    const names: string[] = [
      ...(col.uncategorized ?? []),
      ...Object.values(col.categories ?? {}).flat(),
    ] as string[];
    const unique = [...new Set(names)];
    const icons: IconResult[] = unique.slice(0, BROWSE_LIMIT).map((name) => ({
      id: `${prefix}:${name}`,
      prefix,
      name,
      collection: meta,
    }));
    return NextResponse.json({
      icons,
      total: col.total ?? unique.length,
      collection: meta,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not reach the icon service. Please try again." },
      { status: 502 },
    );
  }
}
