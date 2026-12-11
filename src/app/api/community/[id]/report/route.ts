import { NextResponse, type NextRequest } from "next/server";
import {
  REPORT_HIDE_THRESHOLD,
  parseObjectId,
  publishedIcons,
  type PublishedDoc,
} from "@/lib/server/community";
import { badRequest, requireUser } from "@/lib/server/sync-api";

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/community/[id]/report — report an icon (login required).
 * One report per user. At REPORT_HIDE_THRESHOLD distinct reports the icon
 * is auto-hidden pending review (admin moderation is a later phase; the
 * owner can still see/delete it from My Collection).
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const oid = parseObjectId((await params).id);
  if (!oid) {
    return NextResponse.json({ error: "Icon not found." }, { status: 404 });
  }
  try {
    const col = publishedIcons();
    const doc = (await col.findOne(
      { _id: oid },
      { projection: { reports: 1, status: 1, userId: 1 } },
    )) as unknown as PublishedDoc | null;
    if (!doc || doc.status !== "published") {
      return NextResponse.json({ error: "Icon not found." }, { status: 404 });
    }
    if (doc.userId === auth.user.id) {
      return badRequest("You cannot report your own icon — unpublish it instead.");
    }
    if ((doc.reports ?? []).includes(auth.user.id)) {
      return NextResponse.json({ ok: true, alreadyReported: true });
    }
    const reportCount = (doc.reports ?? []).length + 1;
    await col.updateOne(
      { _id: oid },
      {
        $addToSet: { reports: auth.user.id } as never,
        ...(reportCount >= REPORT_HIDE_THRESHOLD
          ? { $set: { status: "hidden", updatedAt: new Date() } }
          : {}),
      },
    );
    return NextResponse.json({ ok: true, hidden: reportCount >= REPORT_HIDE_THRESHOLD });
  } catch (err) {
    console.error("[api/community/[id]/report] failed:", err);
    return NextResponse.json({ error: "Could not send your report." }, { status: 503 });
  }
}
