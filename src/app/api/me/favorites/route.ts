import { NextResponse, type NextRequest } from "next/server";
import {
  badRequest,
  getUserList,
  putUserList,
  readJsonBody,
  requireUser,
  sanitizeFavorites,
  MAX_FAVORITES,
} from "@/lib/server/sync-api";

/** GET /api/me/favorites — the signed-in user's saved icons. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  try {
    const favorites = await getUserList("user_favorites", auth.user.id, "favorites");
    return NextResponse.json({ favorites });
  } catch (err) {
    console.error("[api/me/favorites] GET failed:", err);
    return NextResponse.json({ error: "Could not load your favorites." }, { status: 503 });
  }
}

/** PUT /api/me/favorites — replace the signed-in user's saved icons. */
export async function PUT(req: NextRequest) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const body = (await readJsonBody(req)) as { favorites?: unknown } | null;
  const favorites = body ? sanitizeFavorites(body.favorites) : null;
  if (!favorites) {
    return badRequest(
      `Expected { favorites: [...] } with at most ${MAX_FAVORITES} valid icon entries.`,
    );
  }
  try {
    await putUserList("user_favorites", auth.user.id, "favorites", favorites);
    return NextResponse.json({ ok: true, count: favorites.length });
  } catch (err) {
    console.error("[api/me/favorites] PUT failed:", err);
    return NextResponse.json({ error: "Could not save your favorites." }, { status: 503 });
  }
}
