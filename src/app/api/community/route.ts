import { NextResponse, type NextRequest } from "next/server";
import { COMMUNITY_CATEGORIES } from "@/lib/community";
import {
  MAX_PUBLISHED_PER_USER,
  cleanText,
  escapeRegex,
  isAuthConfigured,
  notConfigured,
  optionalUser,
  publishedIcons,
  sanitizePublish,
  serializeIcon,
  type PublishedDoc,
} from "@/lib/server/community";
import { badRequest, readJsonBody, requireUser } from "@/lib/server/sync-api";

/**
 * GET /api/community — public gallery list.
 *   ?q= search title/tags/author · ?category= filter
 *   ?sort=newest|likes|downloads · ?page=1&limit=24
 *   ?mine=1 — the signed-in user's own published icons (incl. hidden)
 */
export async function GET(req: NextRequest) {
  if (!isAuthConfigured()) return notConfigured();
  const params = req.nextUrl.searchParams;
  const viewer = await optionalUser(req);

  try {
    const col = publishedIcons();
    if (params.get("mine") === "1") {
      if (!viewer) {
        return NextResponse.json(
          { error: "You must be logged in.", code: "UNAUTHORIZED" },
          { status: 401 },
        );
      }
      const docs = (await col
        .find({ userId: viewer.id })
        .sort({ createdAt: -1 })
        .limit(MAX_PUBLISHED_PER_USER)
        .toArray()) as unknown as PublishedDoc[];
      return NextResponse.json({
        icons: docs.map((d) => serializeIcon(d, viewer.id)),
        total: docs.length,
      });
    }

    const filter: Record<string, unknown> = { status: "published" };
    const category = params.get("category") ?? "";
    if ((COMMUNITY_CATEGORIES as readonly string[]).includes(category)) {
      filter.category = category;
    }
    const q = cleanText(params.get("q") ?? "", 80);
    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ title: rx }, { tags: rx }, { authorName: rx }, { category: rx }];
    }

    const sortParam = params.get("sort");
    const sort: Record<string, 1 | -1> =
      sortParam === "likes"
        ? { likesCount: -1, createdAt: -1 }
        : sortParam === "downloads"
          ? { downloads: -1, createdAt: -1 }
          : { createdAt: -1 };

    const page = Math.max(1, Math.min(1000, Number(params.get("page")) || 1));
    const limit = Math.max(1, Math.min(48, Number(params.get("limit")) || 24));

    // likes is an array; sort by its size via a computed field.
    const pipeline = [
      { $match: filter },
      { $addFields: { likesCount: { $size: { $ifNull: ["$likes", []] } } } },
      { $sort: sort },
      {
        $facet: {
          icons: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          total: [{ $count: "count" }],
        },
      },
    ];
    const [result] = await col.aggregate(pipeline).toArray();
    const docs = (result?.icons ?? []) as unknown as PublishedDoc[];
    const total = (result?.total?.[0]?.count as number | undefined) ?? 0;
    return NextResponse.json({
      icons: docs.map((d) => serializeIcon(d, viewer?.id ?? null)),
      total,
      page,
      limit,
      hasMore: page * limit < total,
    });
  } catch (err) {
    console.error("[api/community] GET failed:", err);
    return NextResponse.json(
      { error: "Could not load the community gallery." },
      { status: 503 },
    );
  }
}

/** POST /api/community — publish one of your designs (login required). */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;

  const body = await readJsonBody(req);
  const parsed = sanitizePublish(body);
  if ("error" in parsed) return badRequest(parsed.error);

  try {
    const col = publishedIcons();
    const existing = await col.countDocuments({ userId: auth.user.id });
    if (existing >= MAX_PUBLISHED_PER_USER) {
      return badRequest(
        `You have reached the limit of ${MAX_PUBLISHED_PER_USER} published icons. Unpublish one first.`,
      );
    }
    const now = new Date();
    const doc = {
      userId: auth.user.id,
      authorName: cleanText(auth.user.name, 80) || "NIconHub user",
      title: parsed.input.title,
      category: parsed.input.category,
      tags: parsed.input.tags,
      license: parsed.input.license,
      description: parsed.input.description,
      design: parsed.input.design,
      svg: parsed.input.svg,
      downloads: 0,
      likes: [] as string[],
      reports: [] as string[],
      status: "published" as const,
      createdAt: now,
      updatedAt: now,
    };
    const { insertedId } = await col.insertOne(doc);
    return NextResponse.json(
      {
        icon: serializeIcon(
          { ...doc, _id: insertedId } as PublishedDoc,
          auth.user.id,
          { includeDesign: true },
        ),
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[api/community] POST failed:", err);
    return NextResponse.json(
      { error: "Could not publish your icon. Try again later." },
      { status: 503 },
    );
  }
}
