import { NextResponse, type NextRequest } from "next/server";
import {
  badRequest,
  getUserList,
  putUserList,
  readJsonBody,
  requireUser,
  sanitizeDesigns,
  MAX_DESIGNS,
} from "@/lib/server/sync-api";

/** GET /api/me/designs — the signed-in user's creator designs. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  try {
    const designs = await getUserList("user_designs", auth.user.id, "designs");
    return NextResponse.json({ designs });
  } catch (err) {
    console.error("[api/me/designs] GET failed:", err);
    return NextResponse.json({ error: "Could not load your designs." }, { status: 503 });
  }
}

/** PUT /api/me/designs — replace the signed-in user's creator designs. */
export async function PUT(req: NextRequest) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const body = (await readJsonBody(req)) as { designs?: unknown } | null;
  const designs = body ? sanitizeDesigns(body.designs) : null;
  if (!designs) {
    return badRequest(
      `Expected { designs: [...] } with at most ${MAX_DESIGNS} valid saved designs.`,
    );
  }
  try {
    await putUserList("user_designs", auth.user.id, "designs", designs);
    return NextResponse.json({ ok: true, count: designs.length });
  } catch (err) {
    console.error("[api/me/designs] PUT failed:", err);
    return NextResponse.json({ error: "Could not save your designs." }, { status: 503 });
  }
}
