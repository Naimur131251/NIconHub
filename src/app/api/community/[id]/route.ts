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

/** Public community icons are loaded by the npm package from other sites. */
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

const notFound = () =>
  NextResponse.json({ error: "Icon not found.", code: "NOT_FOUND" }, { status: 404 });

const publicNotFound = () =>
  NextResponse.json(
    { error: "Icon not found.", code: "NOT_FOUND" },
    { status: 404, headers: CORS_HEADERS },
  );

/** GET /api/community/[id] — public detail (owner also sees hidden). */
export async function GET(req: NextRequest, { params }: Ctx) {
  if (!isAuthConfigured()) return notConfigured();
  const oid = parseObjectId((await params).id);
  if (!oid) return publicNotFound();
  const viewer = await optionalUser(req);
  try {
    const doc = (await publishedIcons().findOne({
      _id: oid,
    })) as unknown as PublishedDoc | null;
    if (!doc) return publicNotFound();
    if (doc.status !== "published" && doc.userId !== viewer?.id) return publicNotFound();
    return NextResponse.json(
      {
        icon: serializeIcon(doc, viewer?.id ?? null, { includeDesign: true }),
      },
      { headers: CORS_HEADERS },
    );
  } catch (err) {
    console.error("[api/community/[id]] GET failed:", err);
    return NextResponse.json(
      { error: "Could not load this icon." },
      { status: 503, headers: CORS_HEADERS },
    );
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
