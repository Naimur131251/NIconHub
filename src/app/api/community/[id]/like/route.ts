import { NextResponse, type NextRequest } from "next/server";
import {
  parseObjectId,
  publishedIcons,
  type PublishedDoc,
} from "@/lib/server/community";
import { requireUser } from "@/lib/server/sync-api";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/community/[id]/like — toggle your like (login required). */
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
      { projection: { likes: 1, status: 1, userId: 1 } },
    )) as unknown as PublishedDoc | null;
    if (!doc || (doc.status !== "published" && doc.userId !== auth.user.id)) {
      return NextResponse.json({ error: "Icon not found." }, { status: 404 });
    }
    const liked = (doc.likes ?? []).includes(auth.user.id);
    await col.updateOne(
      { _id: oid },
      liked
        ? { $pull: { likes: auth.user.id } as never }
        : { $addToSet: { likes: auth.user.id } as never },
    );
    const likes = (doc.likes ?? []).length + (liked ? -1 : 1);
    return NextResponse.json({ liked: !liked, likes: Math.max(0, likes) });
  } catch (err) {
    console.error("[api/community/[id]/like] failed:", err);
    return NextResponse.json({ error: "Could not update your like." }, { status: 503 });
  }
}
