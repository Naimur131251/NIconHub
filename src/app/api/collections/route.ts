import { NextResponse } from "next/server";
import { ICONIFY_API, type CollectionMeta } from "@/lib/iconify";

/** All icon libraries with metadata: GET /api/collections */
export async function GET() {
  try {
    const res = await fetch(`${ICONIFY_API}/collections`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) throw new Error(`Iconify collections failed: ${res.status}`);
    const data: Record<string, CollectionMeta> = await res.json();
    const collections = Object.entries(data)
      .map(([prefix, meta]) => ({ prefix, ...meta }))
      .sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
    return NextResponse.json({ collections });
  } catch {
    return NextResponse.json(
      { error: "Could not reach the icon service. Please try again." },
      { status: 502 },
    );
  }
}
