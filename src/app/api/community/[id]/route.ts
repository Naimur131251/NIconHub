import { NextResponse, type NextRequest } from "next/server";
import {
  isAuthConfigured,
  notConfigured,
  optionalUser,
  parseObjectId,
  publishedIcons,
  serializeIcon,
  type PublishedDoc,
} from "@/lib/server/community";
import { requireUser } from "@/lib/server/sync-api";

type Ctx = { params: Promise<{ id: string }> };

const notFound = () =>
  NextResponse.json({ error: "Icon not found.", code: "NOT_FOUND" }, { status: 404 });

/** GET /api/community/[id] — public detail (owner also sees hidden). */
export async function GET(req: NextRequest, { params }: Ctx) {
  if (!isAuthConfigured()) return notConfigured();
  const oid = parseObjectId((await params).id);
  if (!oid) return notFound();
  const viewer = await optionalUser(req);
  try {
    const doc = (await publishedIcons().findOne({
      _id: oid,
    })) as unknown as PublishedDoc | null;
    if (!doc) return notFound();
    if (doc.status !== "published" && doc.userId !== viewer?.id) return notFound();
    return NextResponse.json({
      icon: serializeIcon(doc, viewer?.id ?? null, { includeDesign: true }),
    });
  } catch (err) {
    console.error("[api/community/[id]] GET failed:", err);
    return NextResponse.json({ error: "Could not load this icon." }, { status: 503 });
  }
}

/** DELETE /api/community/[id] — unpublish/delete your own icon. */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const oid = parseObjectId((await params).id);
  if (!oid) return notFound();
  try {
    // Ownership is part of the filter: you can only delete your own icon.
    const result = await publishedIcons().deleteOne({
      _id: oid,
      userId: auth.user.id,
    });
    if (result.deletedCount === 0) return notFound();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/community/[id]] DELETE failed:", err);
    return NextResponse.json({ error: "Could not delete this icon." }, { status: 503 });
  }
}
