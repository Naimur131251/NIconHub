import { NextRequest, NextResponse } from "next/server";
import { ICONIFY_API } from "@/lib/iconify";

/** Raw SVG markup: GET /api/svg?icon=mdi:home&color=%23ff0000 */
export async function GET(req: NextRequest) {
  const icon = req.nextUrl.searchParams.get("icon") ?? "";
  const color = req.nextUrl.searchParams.get("color") ?? "";
  const match = icon.match(/^([a-z0-9-]+):([a-z0-9-]+)$/);
  if (!match) {
    return NextResponse.json({ error: "Invalid icon id." }, { status: 400 });
  }
  const [, prefix, name] = match;
  const url = new URL(`${ICONIFY_API}/${prefix}/${name}.svg`);
  if (/^#[0-9a-fA-F]{6}$/.test(color)) url.searchParams.set("color", color);

  try {
    const res = await fetch(url, { next: { revalidate: 86400 } });
    if (!res.ok) throw new Error(`Iconify svg failed: ${res.status}`);
    const svg = await res.text();
    return new NextResponse(svg, {
      headers: { "Content-Type": "image/svg+xml; charset=utf-8" },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not fetch this icon's SVG." },
      { status: 502 },
    );
  }
}
