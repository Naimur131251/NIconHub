import { NextRequest, NextResponse } from "next/server";
import { ICONIFY_API, parseIconId, type IconResult } from "@/lib/iconify";

/** Proxy Iconify search: GET /api/search?q=home&prefix=mdi (prefix optional) */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  const prefix = (req.nextUrl.searchParams.get("prefix") ?? "").trim();
  if (!q) return NextResponse.json({ icons: [], total: 0 });

  const url = new URL(`${ICONIFY_API}/search`);
  url.searchParams.set("query", q);
  url.searchParams.set("limit", "192");
  if (prefix) url.searchParams.set("prefix", prefix);

  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`Iconify search failed: ${res.status}`);
    const data = await res.json();
    const icons: IconResult[] = (data.icons ?? []).map((id: string) => {
      const { prefix: p, name } = parseIconId(id);
      return { id, prefix: p, name, collection: data.collections?.[p] };
    });
    return NextResponse.json({ icons, total: data.total ?? icons.length });
  } catch {
    return NextResponse.json(
      { error: "Could not reach the icon service. Please try again." },
      { status: 502 },
    );
  }
}
