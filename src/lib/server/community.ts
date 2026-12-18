import { NextResponse, type NextRequest } from "next/server";
import { ObjectId, type Collection, type Document } from "mongodb";
import {
  designToSvg,
  type Design,
  type IconElement,
  type ShapeType,
} from "@/components/creator/model";
import {
  COMMUNITY_CATEGORIES,
  type CommunityLicense,
  type PublishedIcon,
} from "@/lib/community";
import { getAuth } from "./auth";
import { getDb, isAuthConfigured } from "./db";
import type { SessionUser } from "./sync-api";

/**
 * Community gallery storage + validation (Phase 5).
 *
 * Safety rules:
 * - The stored SVG is ALWAYS generated on the server from validated design
 *   elements (designToSvg). Client-supplied raw SVG is never accepted.
 * - Design elements are rebuilt field-by-field: shape type whitelist,
 *   colors must be hex or "none", numbers clamped, text length-capped
 *   (and XML-escaped by the generator). Nothing user-controlled can break
 *   out of an SVG attribute.
 * - All text fields are stripped of HTML/control characters and capped.
 * - Ownership always comes from the session, never from client input.
 */

export const MAX_PUBLISHED_PER_USER = 100;
export const REPORT_HIDE_THRESHOLD = 5;
const MAX_ELEMENTS = 200;
const MAX_TOTAL_POINTS = 20_000;

export interface PublishedDoc {
  _id: ObjectId;
  userId: string;
  authorName: string;
  title: string;
  category: string;
  tags: string[];
  license: CommunityLicense;
  description: string;
  design: Design;
  svg: string;
  downloads: number;
  likes: string[]; // userIds
  reports: string[]; // userIds (one report per user)
  status: "published" | "hidden";
  createdAt: Date;
  updatedAt: Date;
}

let indexesReady: Promise<void> | null = null;

export function publishedIcons(): Collection<Document> {
  const col = getDb().collection("published_icons");
  if (!indexesReady) {
    indexesReady = Promise.all([
      col.createIndex({ status: 1, createdAt: -1 }),
      col.createIndex({ status: 1, category: 1, createdAt: -1 }),
      col.createIndex({ userId: 1, createdAt: -1 }),
    ])
      .then(() => undefined)
      .catch((err) => {
        console.error("[community] index creation failed:", err);
        indexesReady = null;
      });
  }
  return col;
}

export function notConfigured() {
  return NextResponse.json(
    {
      error:
        "The community gallery is not configured on this server yet (MONGODB_URI / BETTER_AUTH_SECRET missing).",
      code: "AUTH_NOT_CONFIGURED",
    },
    { status: 503 },
  );
}

export { isAuthConfigured };

/** Session user if signed in, else null (never throws). */
export async function optionalUser(req: NextRequest): Promise<SessionUser | null> {
  const auth = getAuth();
  if (!auth) return null;
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    return session?.user ? (session.user as SessionUser) : null;
  } catch {
    return null;
  }
}

export function parseObjectId(id: string): ObjectId | null {
  return /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
}

export function serializeIcon(
  doc: PublishedDoc,
  viewerId: string | null,
  opts: { includeDesign?: boolean } = {},
): PublishedIcon {
  const isOwner = viewerId !== null && doc.userId === viewerId;
  return {
    id: doc._id.toString(),
    title: doc.title,
    authorName: doc.authorName,
    category: doc.category,
    tags: doc.tags ?? [],
    license: doc.license,
    description: doc.description ?? "",
    svg: doc.svg,
    downloads: doc.downloads ?? 0,
    likes: Array.isArray(doc.likes) ? doc.likes.length : 0,
    likedByMe: viewerId !== null && (doc.likes ?? []).includes(viewerId),
    isOwner,
    status: doc.status,
    createdAt: new Date(doc.createdAt).toISOString(),
    ...(opts.includeDesign ? { design: doc.design } : {}),
    ...(isOwner ? { reports: (doc.reports ?? []).length } : {}),
  };
}

/* ------------------------------ validation ------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Strip HTML tags + control characters, collapse whitespace, cap length. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const cleanColor = (v: unknown): string | null =>
  v === "none" || (typeof v === "string" && HEX_COLOR.test(v)) ? v : null;

const clamp = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : fallback;

const SHAPE_TYPES = new Set<string>([
  "circle", "ellipse", "rect", "roundedRect", "triangle", "line",
  "star", "heart", "hexagon", "diamond", "arrow", "text", "path",
]);

/**
 * Rebuild a design from untrusted input, keeping only whitelisted fields
 * with safe values. Returns null when the design is unusable.
 */
export function sanitizeDesign(input: unknown): Design | null {
  if (!isRecord(input) || !Array.isArray(input.elements)) return null;
  if (input.elements.length === 0 || input.elements.length > MAX_ELEMENTS) return null;
  const background =
    input.background === "transparent"
      ? "transparent"
      : cleanColor(input.background);
  if (!background || background === "none") return null;

  const elements: IconElement[] = [];
  let totalPoints = 0;
  for (const raw of input.elements) {
    if (!isRecord(raw)) return null;
    if (typeof raw.type !== "string" || !SHAPE_TYPES.has(raw.type)) return null;
    const fill = cleanColor(raw.fill);
    const stroke = cleanColor(raw.stroke);
    if (fill === null || stroke === null) return null;

    const el: IconElement = {
      id:
        typeof raw.id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(raw.id)
          ? raw.id
          : `el-${elements.length}`,
      type: raw.type as ShapeType,
      name: cleanText(raw.name, 60) || raw.type,
      x: clamp(raw.x, -100, 200, 50),
      y: clamp(raw.y, -100, 200, 50),
      w: clamp(raw.w, 0, 300, 56),
      h: clamp(raw.h, 0, 300, 56),
      rotation: clamp(raw.rotation, -360, 360, 0),
      opacity: clamp(raw.opacity, 0, 1, 1),
      fill,
      stroke,
      strokeWidth: clamp(raw.strokeWidth, 0, 50, 3),
      radius: clamp(raw.radius, 0, 100, 10),
      hidden: raw.hidden === true,
    };

    if (el.type === "text") {
      el.text = cleanText(raw.text, 60);
      el.fontSize = clamp(raw.fontSize, 4, 200, 52);
      el.fontWeight = Math.round(clamp(raw.fontWeight, 100, 900, 800));
    }
    if (raw.strokeCap === "butt" || raw.strokeCap === "round" || raw.strokeCap === "square")
      el.strokeCap = raw.strokeCap;
    if (raw.strokeJoin === "miter" || raw.strokeJoin === "round" || raw.strokeJoin === "bevel")
      el.strokeJoin = raw.strokeJoin;
    if (el.type === "path" && typeof raw.d === "string" && raw.d) {
      // Boolean/outline result: only M/L/Z + numbers ever reach the SVG.
      if (raw.d.length > 60000 || !/^[MLZ0-9,.\-\s]+$/.test(raw.d)) return null;
      el.d = raw.d;
      el.points = [];
    } else if (el.type === "path") {
      if (!Array.isArray(raw.points) || raw.points.length > 5000) return null;
      totalPoints += raw.points.length;
      if (totalPoints > MAX_TOTAL_POINTS) return null;
      const points: { x: number; y: number }[] = [];
      for (const p of raw.points) {
        if (!isRecord(p)) return null;
        points.push({ x: clamp(p.x, -200, 200, 0), y: clamp(p.y, -200, 200, 0) });
      }
      el.points = points;
    }
    elements.push(el);
  }
  if (!elements.some((e) => !e.hidden)) return null;
  return { elements, background };
}

export interface PublishInput {
  title: string;
  category: string;
  tags: string[];
  license: CommunityLicense;
  description: string;
  design: Design;
  svg: string;
}

/** Validate a publish request body. Returns { input } or { error }. */
export function sanitizePublish(
  body: unknown,
): { input: PublishInput } | { error: string } {
  if (!isRecord(body)) return { error: "Invalid request body." };

  const title = cleanText(body.title, 80);
  if (title.length < 2) return { error: "Give your icon a title (at least 2 characters)." };

  const category = typeof body.category === "string" ? body.category : "";
  if (!(COMMUNITY_CATEGORIES as readonly string[]).includes(category)) {
    return { error: "Please choose a category." };
  }

  if (body.license !== "cc0" && body.license !== "cc-by") {
    return { error: "Please choose a license (CC0 or CC BY 4.0)." };
  }

  const rawTags = Array.isArray(body.tags)
    ? body.tags
    : typeof body.tags === "string"
      ? body.tags.split(",")
      : [];
  const tags = [
    ...new Set(
      rawTags
        .map((t) => cleanText(t, 24).toLowerCase().replace(/[^a-z0-9 -]/g, "").trim())
        .filter(Boolean),
    ),
  ].slice(0, 8);

  const design = sanitizeDesign(body.design);
  if (!design) {
    return { error: "This design could not be published (empty or invalid elements)." };
  }

  return {
    input: {
      title,
      category,
      tags,
      license: body.license,
      description: cleanText(body.description, 500),
      design,
      // Server-generated from the validated elements — never client SVG.
      svg: designToSvg(design),
    },
  };
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
