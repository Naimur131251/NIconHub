/**
 * AI icon generation (Google Gemini, free tier via AI Studio).
 *
 * The model only ever returns a JSON description of editor elements in
 * 100x100 board coordinates. Everything it returns is validated and
 * clamped here before it reaches the client, so a bad/hallucinated
 * response can never inject markup or break the editor — the worst case
 * is a few odd-looking shapes the user can delete (or Ctrl+Z).
 */

export const AI_SHAPE_TYPES = [
  "circle",
  "ellipse",
  "rect",
  "roundedRect",
  "triangle",
  "line",
  "star",
  "heart",
  "hexagon",
  "diamond",
  "arrow",
  "text",
] as const;
export type AiShapeType = (typeof AI_SHAPE_TYPES)[number];

export interface AiElement {
  type: AiShapeType;
  name: string;
  x: number; // center, 0-100
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number; // 0-1
  fill: string; // #rrggbb or "none"
  stroke: string;
  strokeWidth: number;
  radius: number;
  text?: string;
  fontSize?: number;
}

const clamp = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const HEX_SHORT = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/;
function sanitizeColor(v: unknown, fallback: string): string {
  if (typeof v !== "string") return fallback;
  const s = v.trim().toLowerCase();
  if (s === "none" || s === "transparent") return "none";
  if (HEX.test(s)) return s;
  const m = s.match(HEX_SHORT);
  if (m) return `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}`;
  return fallback;
}

const NAMES: Record<AiShapeType, string> = {
  circle: "Circle",
  ellipse: "Ellipse",
  rect: "Rectangle",
  roundedRect: "Rounded rectangle",
  triangle: "Triangle",
  line: "Line",
  star: "Star",
  heart: "Heart",
  hexagon: "Hexagon",
  diamond: "Diamond",
  arrow: "Arrow",
  text: "Text",
};

/** Validate/clamp a raw element list from the model. Max 40 elements. */
export function sanitizeAiElements(raw: unknown): AiElement[] {
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { elements?: unknown })?.elements)
      ? ((raw as { elements: unknown[] }).elements as unknown[])
      : [];
  const out: AiElement[] = [];
  for (const item of list.slice(0, 40)) {
    if (!item || typeof item !== "object") continue;
    const e = item as Record<string, unknown>;
    const type = AI_SHAPE_TYPES.includes(e.type as AiShapeType)
      ? (e.type as AiShapeType)
      : null;
    if (!type) continue;
    const el: AiElement = {
      type,
      name:
        typeof e.name === "string" && e.name.trim()
          ? e.name.trim().slice(0, 40)
          : NAMES[type],
      x: clamp(e.x, -20, 120, 50),
      y: clamp(e.y, -20, 120, 50),
      w: clamp(e.w, 2, 120, 50),
      h: clamp(e.h, 2, 120, 50),
      rotation: clamp(e.rotation, -360, 360, 0),
      opacity: clamp(e.opacity, 0.05, 1, 1),
      fill: sanitizeColor(e.fill, type === "line" ? "none" : "#7c3aed"),
      stroke: sanitizeColor(
        e.stroke,
        type === "line" ? "#22d3ee" : "none",
      ),
      strokeWidth: clamp(e.strokeWidth, 0, 20, type === "line" ? 6 : 3),
      radius: clamp(e.radius, 0, 50, type === "roundedRect" ? 14 : 0),
    };
    if (type === "text") {
      el.text =
        typeof e.text === "string" && e.text.trim()
          ? e.text.trim().slice(0, 12)
          : "N";
      el.fontSize = clamp(e.fontSize, 8, 90, 52);
      if (el.fill === "none") el.fill = "#ffffff";
    }
    out.push(el);
  }
  return out;
}

export interface AiMeta {
  title: string;
  tags: string[];
  category: string;
}

// Must match COMMUNITY_CATEGORIES in @/lib/community.
const CATEGORIES = [
  "UI",
  "Social",
  "Business",
  "Technology",
  "Nature",
  "Animals",
  "Food",
  "Travel",
  "Sports",
  "Weather",
  "Emoji",
  "Logo & Brand",
  "Abstract",
  "Other",
];

export function sanitizeAiMeta(raw: unknown): AiMeta | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  const title =
    typeof m.title === "string" ? m.title.trim().slice(0, 80) : "";
  if (title.length < 2) return null;
  const tags = (Array.isArray(m.tags) ? m.tags : [])
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9 -]/g, "").slice(0, 24))
    .filter(Boolean)
    .slice(0, 8);
  const catRaw = typeof m.category === "string" ? m.category : "";
  const category =
    CATEGORIES.find((c) => c.toLowerCase() === catRaw.toLowerCase()) ?? "UI";
  return { title, tags, category };
}

/** Parse model text as JSON, tolerating code fences / surrounding prose. */
export function parseAiJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = Math.min(
      ...["{", "["]
        .map((c) => cleaned.indexOf(c))
        .filter((i) => i >= 0),
    );
    const end = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
    if (Number.isFinite(start) && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

const ELEMENT_SCHEMA = `Each element: {"type": one of ${AI_SHAPE_TYPES.join("|")}, "name": short layer name, "x": center x 0-100, "y": center y 0-100, "w": width, "h": height, "rotation": degrees, "opacity": 0-1, "fill": "#rrggbb" or "none", "stroke": "#rrggbb" or "none", "strokeWidth": number, "radius": corner radius for rect, "text": only for type text (1-3 chars), "fontSize": only for text}.
Coordinates are the CENTER of each element inside a 100x100 board (50,50 is the middle). Keep the icon inside roughly 8..92 on both axes with comfortable padding. Use 2-10 elements, bold simple shapes, a harmonious palette of 1-3 colors, readable at 24px. Background shapes (badge/circle/roundedRect) go first. Lines are horizontal bars rotated as needed (stroke carries the color, fill "none").`;

export const AI_SYSTEM_GENERATE = `You design minimal, professional app/UI icons as layered geometric shapes.
Reply with ONLY a JSON object: {"elements":[...]}. No markdown, no explanation.
${ELEMENT_SCHEMA}`;

export const AI_SYSTEM_REMIX = `You redesign an existing icon made of layered geometric shapes, following the user's instruction while keeping it a clean, readable icon.
You receive the current elements as JSON. Reply with ONLY a JSON object: {"elements":[...]} containing the FULL new element list. No markdown, no explanation.
${ELEMENT_SCHEMA}`;

export const AI_SYSTEM_META = `You name icons for a community gallery. Given the icon's shape elements (types and colors), reply with ONLY a JSON object: {"title": "Short Title Case Name", "tags": ["tag1","tag2",... up to 6 lowercase tags], "category": one of ${CATEGORIES.join("|")}}. No markdown, no explanation.`;

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI is not configured");
    this.name = "AiNotConfiguredError";
  }
}

export type AiErrorKind =
  | "invalid_key"
  | "quota"
  | "model_unavailable"
  | "bad_request"
  | "upstream";

/** Gemini failure with a user-safe message (never contains the API key). */
export class AiRequestError extends Error {
  kind: AiErrorKind;
  status: number;
  constructor(kind: AiErrorKind, status: number, message: string) {
    super(message);
    this.name = "AiRequestError";
    this.kind = kind;
    this.status = status;
  }
}

/**
 * Model fallback chain (Dec 2026): gemini-2.5-flash was deprecated and
 * auto-routes to gemini-3.5-flash-lite, and new AI Studio projects may not
 * have access to older IDs at all — so try current flash models in order.
 * GEMINI_MODEL (if set) always goes first. On 404 / model-not-found we try
 * the next model; auth/quota errors stop immediately (retrying another
 * model cannot fix them).
 */
const MODEL_FALLBACKS = [
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-flash-lite-latest",
  "gemini-2.5-flash",
];

function modelChain(): string[] {
  const preferred = process.env.GEMINI_MODEL?.trim();
  const chain = preferred ? [preferred, ...MODEL_FALLBACKS] : MODEL_FALLBACKS;
  return [...new Set(chain)];
}

function classify(status: number, detail: string): AiErrorKind {
  const d = detail.toLowerCase();
  if (status === 429 || d.includes("resource_exhausted") || d.includes("quota"))
    return "quota";
  if (
    status === 401 ||
    status === 403 ||
    d.includes("api key not valid") ||
    d.includes("api_key_invalid") ||
    d.includes("permission_denied") ||
    d.includes("unauthenticated")
  )
    return "invalid_key";
  if (
    status === 404 ||
    d.includes("not found") ||
    d.includes("not supported for generatecontent") ||
    d.includes("is not available")
  )
    return "model_unavailable";
  if (status === 400) return "bad_request";
  return "upstream";
}

const USER_MESSAGES: Record<AiErrorKind, string> = {
  invalid_key:
    "AI key was rejected by Google. Check GEMINI_API_KEY in Vercel env (copy it again from aistudio.google.com, no quotes/spaces), then redeploy.",
  quota:
    "AI free quota is used up for now. Wait a bit and try again, or check quota in Google AI Studio.",
  model_unavailable:
    "No Gemini model was available for this API key. Set GEMINI_MODEL in Vercel env to a model your AI Studio shows (e.g. gemini-3.8-flash), then redeploy.",
  bad_request:
    "AI request was rejected by Google. Check Vercel function logs for the exact error.",
  upstream: "AI request failed. Please try again in a moment.",
};

/** One Gemini generateContent call, with model fallback. Throws AiNotConfiguredError without a key. */
export async function callGemini(
  system: string,
  user: string,
): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new AiNotConfiguredError();

  let lastError: AiRequestError | null = null;
  for (const model of modelChain()) {
    let res: Response;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // Documented auth for the Gemini Developer API (never Bearer).
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: user }] }],
            generationConfig: {
              // NOTE: no temperature/topP/topK — Gemini 3+ deprecates
              // sampling controls and newer models reject them with 400.
              maxOutputTokens: 4096,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(45_000),
        },
      );
    } catch (err) {
      console.error(`[ai/gemini] model=${model} network error`, err);
      throw new AiRequestError("upstream", 502, USER_MESSAGES.upstream);
    }

    if (res.ok) {
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part.text ?? "")
        .join("");
      if (!text.trim())
        throw new AiRequestError("upstream", 502, USER_MESSAGES.upstream);
      return text;
    }

    const detail = await res.text().catch(() => "");
    // Server-side only (Vercel function logs). Never log the key.
    console.error(
      `[ai/gemini] model=${model} status=${res.status} body=${detail.slice(0, 500)}`,
    );
    const kind = classify(res.status, detail);
    lastError = new AiRequestError(kind, res.status, USER_MESSAGES[kind]);
    // Only a missing/unavailable model is worth retrying with the next ID.
    // A 400 that says the model is unsupported also falls through via
    // classify(); other 400/401/403/429 stop here with a clear message.
    if (kind !== "model_unavailable") throw lastError;
  }
  throw (
    lastError ??
    new AiRequestError(
      "model_unavailable",
      404,
      USER_MESSAGES.model_unavailable,
    )
  );
}
