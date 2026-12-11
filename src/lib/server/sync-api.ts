import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "./auth";
import { getDb } from "./db";

/**
 * Shared helpers for the per-user sync endpoints (/api/me/*).
 * The user id always comes from the session — never from client input —
 * so a user can only ever read/write their own data.
 */

export const MAX_FAVORITES = 1000;
export const MAX_DESIGNS = 200;
export const MAX_ELEMENTS_PER_DESIGN = 200;
const MAX_BODY_BYTES = 2_000_000;

export type SessionUser = { id: string; email: string; name: string };

export async function requireUser(
  req: NextRequest,
): Promise<{ user: SessionUser } | { error: NextResponse }> {
  const auth = getAuth();
  if (!auth) {
    return {
      error: NextResponse.json(
        {
          error:
            "Accounts are not configured on this server yet (MONGODB_URI / BETTER_AUTH_SECRET missing).",
          code: "AUTH_NOT_CONFIGURED",
        },
        { status: 503 },
      ),
    };
  }
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return {
        error: NextResponse.json(
          { error: "You must be logged in.", code: "UNAUTHORIZED" },
          { status: 401 },
        ),
      };
    }
    return { user: session.user as SessionUser };
  } catch (err) {
    console.error("[api/me] session lookup failed:", err);
    return {
      error: NextResponse.json(
        { error: "Could not verify your session. Try again later." },
        { status: 503 },
      ),
    };
  }
}

/** Read a JSON body with a hard size cap. Returns null on invalid/oversized. */
export async function readJsonBody(req: NextRequest): Promise<unknown> {
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message, code: "BAD_REQUEST" }, { status: 400 });
}

const ICON_ID = /^[a-z0-9-]+:[a-z0-9-]+$/;
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isShortString = (v: unknown, max = 200): v is string =>
  typeof v === "string" && v.length <= max;

/** Validate + sanitize a favorites array. Returns null when invalid. */
export function sanitizeFavorites(input: unknown): unknown[] | null {
  if (!Array.isArray(input) || input.length > MAX_FAVORITES) return null;
  const seen = new Set<string>();
  const out: unknown[] = [];
  for (const item of input) {
    if (!isRecord(item)) return null;
    const { id, prefix, name, savedAt, collection } = item;
    if (!isShortString(id, 120) || !ICON_ID.test(id)) return null;
    if (!isShortString(prefix, 60) || !isShortString(name, 80)) return null;
    if (id !== `${prefix}:${name}`) return null;
    if (seen.has(id)) continue;
    seen.add(id);
    const clean: Record<string, unknown> = {
      id,
      prefix,
      name,
      savedAt: typeof savedAt === "number" && Number.isFinite(savedAt) ? savedAt : Date.now(),
    };
    if (isRecord(collection)) {
      // Keep only the display metadata the UI uses; drop anything else.
      const meta: Record<string, unknown> = {};
      if (isShortString(collection.name)) meta.name = collection.name;
      if (isShortString(collection.category)) meta.category = collection.category;
      if (typeof collection.total === "number") meta.total = collection.total;
      if (typeof collection.palette === "boolean") meta.palette = collection.palette;
      if (isRecord(collection.author) && isShortString(collection.author.name)) {
        meta.author = {
          name: collection.author.name,
          ...(isShortString(collection.author.url, 500)
            ? { url: collection.author.url }
            : {}),
        };
      }
      if (isRecord(collection.license)) {
        const license: Record<string, unknown> = {};
        if (isShortString(collection.license.title)) license.title = collection.license.title;
        if (isShortString(collection.license.spdx, 60)) license.spdx = collection.license.spdx;
        if (isShortString(collection.license.url, 500)) license.url = collection.license.url;
        if (Object.keys(license).length) meta.license = license;
      }
      if (Object.keys(meta).length) clean.collection = meta;
    }
    out.push(clean);
  }
  return out;
}

const SHAPE_TYPES = new Set([
  "circle", "ellipse", "rect", "roundedRect", "triangle", "line",
  "star", "heart", "hexagon", "diamond", "arrow", "text", "path",
]);

/** Validate + sanitize a saved-designs array. Returns null when invalid. */
export function sanitizeDesigns(input: unknown): unknown[] | null {
  if (!Array.isArray(input) || input.length > MAX_DESIGNS) return null;
  const seen = new Set<string>();
  const out: unknown[] = [];
  for (const item of input) {
    if (!isRecord(item)) return null;
    const { id, name, updatedAt, design } = item;
    if (!isShortString(id, 80) || !id) return null;
    if (!isShortString(name, 120)) return null;
    if (!isRecord(design) || !Array.isArray(design.elements)) return null;
    if (design.elements.length > MAX_ELEMENTS_PER_DESIGN) return null;
    if (!isShortString(design.background, 40)) return null;
    for (const el of design.elements) {
      if (!isRecord(el)) return null;
      if (!isShortString(el.id, 80) || !isShortString(el.type, 20)) return null;
      if (!SHAPE_TYPES.has(el.type as string)) return null;
      for (const key of ["x", "y", "w", "h", "rotation", "opacity", "strokeWidth", "radius"]) {
        if (typeof el[key] !== "number" || !Number.isFinite(el[key] as number)) return null;
      }
      if (!isShortString(el.fill, 40) || !isShortString(el.stroke, 40)) return null;
      if (el.points !== undefined) {
        if (!Array.isArray(el.points) || el.points.length > 5000) return null;
      }
      if (el.text !== undefined && !isShortString(el.text, 100)) return null;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name,
      updatedAt:
        typeof updatedAt === "number" && Number.isFinite(updatedAt) ? updatedAt : Date.now(),
      design,
    });
  }
  return out;
}

type SyncCollection = "user_favorites" | "user_designs";

export async function getUserList(
  collection: SyncCollection,
  userId: string,
  field: "favorites" | "designs",
): Promise<unknown[]> {
  const doc = await getDb()
    .collection(collection)
    .findOne({ _id: userId as never });
  const list = doc?.[field];
  return Array.isArray(list) ? list : [];
}

export async function putUserList(
  collection: SyncCollection,
  userId: string,
  field: "favorites" | "designs",
  list: unknown[],
): Promise<void> {
  await getDb()
    .collection(collection)
    .updateOne(
      { _id: userId as never },
      { $set: { [field]: list, updatedAt: new Date() } },
      { upsert: true },
    );
}
