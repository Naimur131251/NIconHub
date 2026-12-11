import { NextResponse, type NextRequest } from "next/server";
import {
  isAuthConfigured,
  notConfigured,
  parseObjectId,
  publishedIcons,
} from "@/lib/server/community";

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/community/[id]/download — increment the download counter.
 * Public and fire-and-forget from the client; the file itself is generated
 * in the browser from the stored (server-generated) SVG.
 */
export async function POST(_req: NextRequest, { params }: Ctx) {
  if (!isAuthConfigured()) return notConfigured();
  const oid = parseObjectId((await params).id);
  if (!oid) {
    return NextResponse.json({ error: "Icon not found." }, { status: 404 });
  }
  try {
    const result = await publishedIcons().updateOne(
      { _id: oid, status: "published" },
      { $inc: { downloads: 1 } },
    );
    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Icon not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/community/[id]/download] failed:", err);
    return NextResponse.json({ error: "Could not count the download." }, { status: 503 });
  }
}
