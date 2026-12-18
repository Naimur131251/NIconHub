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

/** One Gemini generateContent call. Throws AiNotConfiguredError without a key. */
export async function callGemini(
  system: string,
  user: string,
): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new AiNotConfiguredError();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(45_000),
    },
  );
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Gemini request failed (${res.status}): ${detail.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("");
  if (!text.trim()) throw new Error("Gemini returned an empty response");
  return text;
}
