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

const ELEMENT_SCHEMA = `Each element: {"type": one of ${AI_SHAPE_TYPES.join("|")}, "name": short descriptive layer name (e.g. "cup body", "steam curl", "window shine"), "x": center x 0-100, "y": center y 0-100, "w": width, "h": height, "rotation": degrees, "opacity": 0-1, "fill": "#rrggbb" or "none", "stroke": "#rrggbb" or "none", "strokeWidth": number, "radius": corner radius for rect/roundedRect, "text": only for type text (1-3 chars), "fontSize": only for text}.
Coordinates are the CENTER of each element inside a 100x100 board (50,50 is the middle). Element order = paint order: back layers first, details/highlights last. Keep the whole composition inside roughly 6..94 on both axes.
Shape tricks you SHOULD use: ellipse = body/eye/liquid/shadow; triangle rotated = ear/fin/flame/nose/leaf; line = whisker/steam/spark/speed-line (horizontal bar, rotate it; color in stroke, fill "none", strokeWidth 3-7); circle with fill "none" + thick stroke = ring/handle/arc illusion; low-opacity ellipse = soft shadow, blush, glow; small white ellipse/rect at opacity 0.35-0.8 = glossy highlight; star/diamond/heart/hexagon = accents and clever focal points; overlapping shapes in a slightly darker shade = depth and folded/3D feel.`;

const DESIGN_RULES = `DESIGN RULES — follow every one:
1. SILHOUETTE FIRST: the subject must be instantly recognizable from its outline alone at 24px. Build one strong main shape, then layer details on it.
2. RICH, NOT PLAIN: use 8-20 elements (style rules below may override). A generic 4-6 shape pictogram is a FAILURE. Add the details a human designer would: highlights, a soft shadow or glow, inner details, small accents (sparkles, dots, motion lines), and one delightful surprise.
3. NO PLAIN BACKGROUND: never put a big roundedRect/circle "background" behind the subject unless the user explicitly asks for a badge/app-icon tile. The icon itself is the hero; use negative space.
4. CLEVER, NOT LITERAL: prefer a memorable metaphor or combination (coffee cup whose steam forms a heart, rocket with a star window, bag with a heart clasp). Slight tilt (rotation -8..8 on the main group) and asymmetry feel alive; perfectly centered static clip-art feels dead.
5. PALETTE: 2-4 harmonious colors max (plus white/black/dark-brown neutrals). Pick a main color, a darker shade of it for depth/shadow, and one accent that pops. Never rainbow, never muddy grays everywhere. If the user names a color, build the palette around it.
6. CONSISTENT LANGUAGE: either mostly filled shapes OR mostly consistent strokes — do not mix random thin outlines with flat fills. Corners consistently round or consistently sharp.
7. DEPTH: layer back-to-front — shadow/glow, main body, darker shade side, inner details, face/features, highlight, tiny accents last.
8. BALANCE: optical center slightly above 50 (main mass around y 46-52), even padding, nothing accidentally clipped at the edges, no element floating without purpose.
9. Before answering, silently critique: "Would this look at home next to Linear/Notion/Duolingo icons? Is there a highlight, a shadow, an accent, a clever twist?" If not, add them.`;

const FEW_SHOT = `EXAMPLES of the quality bar (study the layering, palette, highlights, accents — do NOT copy them unless asked):

Prompt "rocket icon" ->
{"elements":[
{"type":"circle","name":"soft glow","x":50,"y":48,"w":78,"h":78,"rotation":0,"opacity":0.14,"fill":"#38bdf8","stroke":"none","strokeWidth":0,"radius":0},
{"type":"triangle","name":"outer flame","x":50,"y":82,"w":22,"h":26,"rotation":180,"opacity":1,"fill":"#f97316","stroke":"none","strokeWidth":0,"radius":0},
{"type":"triangle","name":"inner flame","x":50,"y":80,"w":12,"h":17,"rotation":180,"opacity":1,"fill":"#facc15","stroke":"none","strokeWidth":0,"radius":0},
{"type":"triangle","name":"left fin","x":31,"y":66,"w":18,"h":26,"rotation":-24,"opacity":1,"fill":"#e11d48","stroke":"none","strokeWidth":0,"radius":0},
{"type":"triangle","name":"right fin","x":69,"y":66,"w":18,"h":26,"rotation":24,"opacity":1,"fill":"#e11d48","stroke":"none","strokeWidth":0,"radius":0},
{"type":"ellipse","name":"body","x":50,"y":44,"w":34,"h":62,"rotation":0,"opacity":1,"fill":"#f1f5f9","stroke":"none","strokeWidth":0,"radius":0},
{"type":"ellipse","name":"body shade","x":59,"y":47,"w":16,"h":54,"rotation":0,"opacity":0.18,"fill":"#64748b","stroke":"none","strokeWidth":0,"radius":0},
{"type":"triangle","name":"nose cone","x":50,"y":17,"w":24,"h":22,"rotation":0,"opacity":1,"fill":"#e11d48","stroke":"none","strokeWidth":0,"radius":0},
{"type":"circle","name":"window ring","x":50,"y":40,"w":19,"h":19,"rotation":0,"opacity":1,"fill":"#0ea5e9","stroke":"#e11d48","strokeWidth":4,"radius":0},
{"type":"ellipse","name":"window shine","x":45,"y":35,"w":7,"h":5,"rotation":-30,"opacity":0.85,"fill":"#ffffff","stroke":"none","strokeWidth":0,"radius":0},
{"type":"roundedRect","name":"body stripe","x":50,"y":60,"w":30,"h":7,"rotation":0,"opacity":1,"fill":"#38bdf8","stroke":"none","strokeWidth":0,"radius":3},
{"type":"star","name":"sparkle left","x":18,"y":26,"w":11,"h":11,"rotation":15,"opacity":1,"fill":"#facc15","stroke":"none","strokeWidth":0,"radius":0},
{"type":"star","name":"sparkle right","x":83,"y":38,"w":8,"h":8,"rotation":-10,"opacity":0.9,"fill":"#facc15","stroke":"none","strokeWidth":0,"radius":0},
{"type":"line","name":"speed line","x":22,"y":58,"w":14,"h":4,"rotation":90,"opacity":0.55,"fill":"none","stroke":"#38bdf8","strokeWidth":4,"radius":0}]}

Prompt "cat icon" ->
{"elements":[
{"type":"triangle","name":"left ear","x":30,"y":26,"w":24,"h":28,"rotation":-14,"opacity":1,"fill":"#f59e0b","stroke":"none","strokeWidth":0,"radius":0},
{"type":"triangle","name":"right ear","x":70,"y":26,"w":24,"h":28,"rotation":14,"opacity":1,"fill":"#f59e0b","stroke":"none","strokeWidth":0,"radius":0},
{"type":"triangle","name":"left inner ear","x":31,"y":29,"w":12,"h":15,"rotation":-14,"opacity":1,"fill":"#fda4af","stroke":"none","strokeWidth":0,"radius":0},
{"type":"triangle","name":"right inner ear","x":69,"y":29,"w":12,"h":15,"rotation":14,"opacity":1,"fill":"#fda4af","stroke":"none","strokeWidth":0,"radius":0},
{"type":"circle","name":"head","x":50,"y":55,"w":64,"h":58,"rotation":0,"opacity":1,"fill":"#fbbf24","stroke":"none","strokeWidth":0,"radius":0},
{"type":"ellipse","name":"muzzle","x":50,"y":68,"w":34,"h":24,"rotation":0,"opacity":1,"fill":"#fef3c7","stroke":"none","strokeWidth":0,"radius":0},
{"type":"line","name":"forehead stripe","x":50,"y":34,"w":4,"h":10,"rotation":90,"opacity":0.5,"fill":"none","stroke":"#b45309","strokeWidth":4,"radius":0},
{"type":"ellipse","name":"left eye","x":37,"y":54,"w":8,"h":12,"rotation":0,"opacity":1,"fill":"#1c1917","stroke":"none","strokeWidth":0,"radius":0},
{"type":"ellipse","name":"right eye","x":63,"y":54,"w":8,"h":12,"rotation":0,"opacity":1,"fill":"#1c1917","stroke":"none","strokeWidth":0,"radius":0},
{"type":"circle","name":"left eye shine","x":35,"y":50,"w":3,"h":3,"rotation":0,"opacity":1,"fill":"#ffffff","stroke":"none","strokeWidth":0,"radius":0},
{"type":"circle","name":"right eye shine","x":61,"y":50,"w":3,"h":3,"rotation":0,"opacity":1,"fill":"#ffffff","stroke":"none","strokeWidth":0,"radius":0},
{"type":"triangle","name":"nose","x":50,"y":64,"w":9,"h":7,"rotation":180,"opacity":1,"fill":"#f43f5e","stroke":"none","strokeWidth":0,"radius":0},
{"type":"ellipse","name":"left blush","x":28,"y":66,"w":12,"h":7,"rotation":0,"opacity":0.55,"fill":"#fb7185","stroke":"none","strokeWidth":0,"radius":0},
{"type":"ellipse","name":"right blush","x":72,"y":66,"w":12,"h":7,"rotation":0,"opacity":0.55,"fill":"#fb7185","stroke":"none","strokeWidth":0,"radius":0},
{"type":"line","name":"whisker left","x":18,"y":62,"w":16,"h":3,"rotation":-8,"opacity":0.7,"fill":"none","stroke":"#92400e","strokeWidth":3,"radius":0},
{"type":"line","name":"whisker right","x":82,"y":62,"w":16,"h":3,"rotation":8,"opacity":0.7,"fill":"none","stroke":"#92400e","strokeWidth":3,"radius":0}]}

Prompt "shopping bag icon" ->
{"elements":[
{"type":"ellipse","name":"ground shadow","x":50,"y":90,"w":56,"h":9,"rotation":0,"opacity":0.18,"fill":"#1e293b","stroke":"none","strokeWidth":0,"radius":0},
{"type":"circle","name":"handle","x":50,"y":30,"w":34,"h":34,"rotation":0,"opacity":1,"fill":"none","stroke":"#7c2d12","strokeWidth":6,"radius":0},
{"type":"roundedRect","name":"bag body","x":50,"y":60,"w":58,"h":54,"rotation":0,"opacity":1,"fill":"#f97316","stroke":"none","strokeWidth":0,"radius":8},
{"type":"rect","name":"side shade","x":71,"y":60,"w":16,"h":54,"rotation":0,"opacity":0.22,"fill":"#7c2d12","stroke":"none","strokeWidth":0,"radius":0},
{"type":"rect","name":"top fold","x":50,"y":37,"w":58,"h":9,"rotation":0,"opacity":1,"fill":"#ea580c","stroke":"none","strokeWidth":0,"radius":0},
{"type":"circle","name":"left rivet","x":38,"y":44,"w":6,"h":6,"rotation":0,"opacity":1,"fill":"#ffedd5","stroke":"none","strokeWidth":0,"radius":0},
{"type":"circle","name":"right rivet","x":62,"y":44,"w":6,"h":6,"rotation":0,"opacity":1,"fill":"#ffedd5","stroke":"none","strokeWidth":0,"radius":0},
{"type":"heart","name":"heart clasp","x":50,"y":64,"w":26,"h":24,"rotation":0,"opacity":1,"fill":"#fff7ed","stroke":"none","strokeWidth":0,"radius":0},
{"type":"ellipse","name":"heart shine","x":44,"y":57,"w":8,"h":5,"rotation":-25,"opacity":0.8,"fill":"#ffffff","stroke":"none","strokeWidth":0,"radius":0},
{"type":"line","name":"body highlight","x":30,"y":62,"w":5,"h":34,"rotation":90,"opacity":0.35,"fill":"none","stroke":"#ffffff","strokeWidth":5,"radius":0},
{"type":"star","name":"sparkle","x":84,"y":24,"w":12,"h":12,"rotation":12,"opacity":1,"fill":"#facc15","stroke":"none","strokeWidth":0,"radius":0}]}`;

/** Concrete per-style rules; unknown/empty style = rich default. */
export function aiStyleRules(style: string): string {
  switch (style.trim().toLowerCase()) {
    case "minimal":
      return "STYLE = MINIMAL: only 4-7 elements, one main silhouette + at most 2 details, 1-2 colors, generous negative space, no shadow/glow/sparkles. Elegant restraint is the creativity here.";
    case "outline":
      return "STYLE = OUTLINE: stroke-only line icon. Every element fill \"none\" (tiny accent dots may be filled), ONE consistent strokeWidth 5-7 everywhere, one ink color + at most one accent color, round friendly geometry, 6-12 elements. Inner detail lines thinner is NOT allowed — same weight throughout.";
    case "filled":
      return "STYLE = FILLED: flat filled shapes, stroke \"none\" everywhere, 8-16 elements, layered shades of 2-3 colors for depth, white/negative-space cutouts for inner detail, highlight + soft shadow included.";
    case "bold":
      return "STYLE = BOLD: chunky thick shapes, very high contrast, 6-12 large elements, strokeWidth 8-12 if strokes are used, saturated colors, tiny details removed — must read from across the room at 16px.";
    default:
      return "STYLE = RICH (default): full creative treatment — 10-18 elements, layered depth, highlight, soft shadow or glow, one accent color pop, one clever twist. This is your portfolio piece, not a pictogram.";
  }
}

export const AI_SYSTEM_GENERATE = `You are a senior icon designer (the kind whose work ships in Linear, Notion, Duolingo and top app stores). You design delightful, professional icons as layered geometric shapes.
Reply with ONLY a JSON object: {"elements":[...]}. No markdown, no explanation.
${ELEMENT_SCHEMA}
${DESIGN_RULES}
${FEW_SHOT}`;

export const AI_SYSTEM_META = `You name icons for a community gallery. Given the icon's shape elements (types and colors), reply with ONLY a JSON object: {"title": "Short Title Case Name", "tags": ["tag1","tag2",... up to 6 lowercase tags], "category": one of ${CATEGORIES.join("|")}}. No markdown, no explanation.`;

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI is not configured");
    this.name = "AiNotConfiguredError";
  }
}

export type AiErrorKind =
  | "invalid_key"
  | "permission_denied"
  | "quota"
  | "model_unavailable"
  | "bad_request"
  | "upstream";

/**
 * Gemini failure with a user-safe message (never contains the API key).
 * `detail` carries Google's own error status + message (sanitized,
 * <=300 chars) so failures are diagnosable from the API response itself
 * without needing Vercel function logs.
 */
export class AiRequestError extends Error {
  kind: AiErrorKind;
  status: number;
  detail: string;
  constructor(kind: AiErrorKind, status: number, message: string, detail = "") {
    super(message);
    this.name = "AiRequestError";
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

/** Strip anything key-like and cap length before a detail leaves the server. */
export function sanitizeAiDetail(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[key]")
    .replace(/([?&]key=)[^&\s"']+/gi, "$1[key]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

/** Pull "STATUS: message" out of a Google error body (JSON or plain). */
export function googleErrorDetail(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body) as {
      error?: { status?: string; message?: string; code?: number };
    };
    const e = parsed.error;
    if (e && (e.message || e.status)) {
      return sanitizeAiDetail(
        `HTTP ${status} ${e.status ?? ""}: ${e.message ?? ""}`,
      );
    }
  } catch {
    /* plain-text body */
  }
  return sanitizeAiDetail(`HTTP ${status}: ${body}`);
}

/**
 * Model fallback chain (Dec 2026): gemini-2.5-flash was deprecated and
 * auto-routes to gemini-3.5-flash-lite, and new AI Studio projects may not
 * have access to older IDs at all. Stronger flash models go first for
 * creative quality; lite models are the reliable fallback.
 * GEMINI_MODEL (if set) always goes first. We move to the next model on
 * 404 (not found), 503 UNAVAILABLE (high demand — per-model), and 429
 * (quota is per-model too), with a short pause between models; only
 * auth/permission errors stop immediately.
 */
const MODEL_FALLBACKS = [
  // Stronger models first for creative quality — the 503/429 fallback
  // below already moves on when a model is busy or quota-capped, so
  // quality-first ordering costs nothing but a short pause.
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-2.5-flash",
];

/** Models the user may pick in the AI panel (allowlist — the client can
 * never make the server call an arbitrary model ID). */
export const AI_MODEL_CHOICES = [
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
] as const;

function modelChain(requested?: string): string[] {
  // User's pick (allowlisted) first, then GEMINI_MODEL env, then the
  // quality-first fallback chain — busy/quota models fall through.
  const pick =
    requested && (AI_MODEL_CHOICES as readonly string[]).includes(requested)
      ? requested
      : undefined;
  const preferred = process.env.GEMINI_MODEL?.trim();
  const chain = [
    ...(pick ? [pick] : []),
    ...(preferred ? [preferred] : []),
    ...MODEL_FALLBACKS,
  ];
  return [...new Set(chain)];
}

export function classifyAiError(status: number, detail: string): AiErrorKind {
  const d = detail.toLowerCase();
  if (status === 429 || d.includes("resource_exhausted") || d.includes("quota"))
    return "quota";
  if (
    d.includes("api_key_invalid") ||
    d.includes("api key not valid") ||
    d.includes("api key expired") ||
    status === 401 ||
    d.includes("unauthenticated")
  )
    return "invalid_key";
  if (
    status === 403 ||
    d.includes("permission_denied") ||
    d.includes("permission denied") ||
    d.includes("has not been used") ||
    d.includes("is disabled") ||
    d.includes("referer") ||
    d.includes("ip address") ||
    d.includes("blocked")
  )
    return "permission_denied";
  if (
    status === 404 ||
    d.includes("not_found") ||
    d.includes("not found") ||
    d.includes("not supported for generatecontent") ||
    d.includes("is not available")
  )
    return "model_unavailable";
  if (
    status === 503 ||
    d.includes("unavailable") ||
    d.includes("high demand") ||
    d.includes("overloaded")
  )
    return "model_unavailable";
  if (status === 400 || d.includes("invalid_argument")) return "bad_request";
  return "upstream";
}

const USER_MESSAGES: Record<AiErrorKind, string> = {
  invalid_key:
    "Google says the API key is invalid. Re-copy GEMINI_API_KEY from aistudio.google.com into Vercel env (no quotes/spaces), then redeploy.",
  permission_denied:
    "Google denied permission for this key/project. In AI Studio/Google Cloud check: Generative Language API enabled, key has no website/IP restriction blocking server calls, and the project is the one the key was made in. See detail.",
  quota:
    "AI free quota is used up for now. Wait a bit and try again, or check quota in Google AI Studio.",
  model_unavailable:
    "All Gemini models are busy or unavailable right now (high demand). Wait a minute and try again. See detail.",
  bad_request:
    "Google rejected the AI request shape. See detail for Google's exact reason.",
  upstream: "AI request failed. Please try again in a moment.",
};

/**
 * Request-shape variants, tried in order on HTTP 400 INVALID_ARGUMENT.
 * Some models/projects reject responseMimeType or systemInstruction;
 * rather than failing, retry with a plainer body that every
 * generateContent endpoint accepts. Auth/quota/model errors never
 * retry variants (a different body cannot fix them).
 */
function requestBody(
  variant: number,
  system: string,
  user: string,
): Record<string, unknown> {
  if (variant === 0) {
    return {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        // NOTE: no temperature/topP/topK — Gemini 3+ deprecates
        // sampling controls and newer models reject them with 400.
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
        // Icon JSON needs little reasoning; default thinking (medium
        // on 3.8 Flash) made responses slow enough to hit timeouts.
        // "low" is supported across the whole chain ("minimal" is
        // rejected with 400 on 3.8 Flash). If a model rejects this
        // field, the 400 variant retry below drops it.
        thinkingConfig: { thinkingLevel: "low" },
      },
    };
  }
  if (variant === 1) {
    // Same, but without responseMimeType (unsupported on some models).
    return {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { maxOutputTokens: 8192 },
    };
  }
  // Plainest shape: system prompt folded into the user turn,
  // no systemInstruction, no generationConfig at all.
  return {
    contents: [
      { role: "user", parts: [{ text: `${system}\n\n${user}` }] },
    ],
  };
}

/** Per-attempt cap: a hung model must not eat the whole request. */
const PER_MODEL_TIMEOUT_MS = 25_000;
/** Total budget across the whole fallback chain (Vercel-safe). */
const TOTAL_BUDGET_MS = 50_000;

/** One Gemini generateContent call, with model fallback. Throws AiNotConfiguredError without a key. */
export async function callGemini(
  system: string,
  user: string,
  requestedModel?: string,
): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new AiNotConfiguredError();

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastError: AiRequestError | null = null;
  for (const model of modelChain(requestedModel)) {
    // Don't start another model if the total budget is nearly spent —
    // return the best error we have instead of hanging the function.
    if (Date.now() > deadline - 3_000) break;
    for (let variant = 0; variant < 3; variant++) {
      const remaining = deadline - Date.now();
      if (remaining < 3_000) break;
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
            body: JSON.stringify(requestBody(variant, system, user)),
            signal: AbortSignal.timeout(
              Math.min(PER_MODEL_TIMEOUT_MS, remaining),
            ),
          },
        );
      } catch (err) {
        // Network error / timeout is per-model too (a hung or
        // overloaded model must not kill the request): record it and
        // fall through to the next model, like 503/429.
        console.error(`[ai/gemini] model=${model} network error`, err);
        lastError = new AiRequestError(
          "upstream",
          502,
          USER_MESSAGES.upstream,
          sanitizeAiDetail(
            `model=${model} Network error reaching Google: ${err instanceof Error ? err.message : String(err)}`,
          ),
        );
        await new Promise((r) => setTimeout(r, 600));
        break;
      }

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: {
            content?: { parts?: { text?: string }[] };
            finishReason?: string;
          }[];
          promptFeedback?: { blockReason?: string };
        };
        const text = (data.candidates?.[0]?.content?.parts ?? [])
          .map((part) => part.text ?? "")
          .join("");
        if (!text.trim()) {
          const why =
            data.promptFeedback?.blockReason ??
            data.candidates?.[0]?.finishReason ??
            "empty response";
          lastError = new AiRequestError(
            "upstream",
            502,
            USER_MESSAGES.upstream,
            sanitizeAiDetail(`Model ${model} returned no text (${why})`),
          );
          break; // empty/blocked on this model — try the next one
        }
        return text;
      }

      const body = await res.text().catch(() => "");
      const detail = googleErrorDetail(res.status, body);
      // Server-side only (Vercel function logs). Never log the key.
      console.error(
        `[ai/gemini] model=${model} variant=${variant} status=${res.status} body=${body.slice(0, 500)}`,
      );
      const kind = classifyAiError(res.status, detail);
      lastError = new AiRequestError(
        kind,
        res.status,
        USER_MESSAGES[kind],
        `model=${model} ${detail}`,
      );
      if (kind === "bad_request" && variant < 2) continue; // plainer body
      if (kind === "model_unavailable" || kind === "quota") {
        // 404 not-found, 503 high-demand and 429 quota are all
        // per-model — the next model may work fine. Short pause so a
        // demand spike gets a moment to pass, then try the next ID.
        // Only fail once every model in the chain is exhausted.
        await new Promise((r) => setTimeout(r, 600));
        break;
      }
      // invalid key / permission / upstream: stop, say exactly why.
      throw lastError;
    }
  }
  throw (
    lastError ??
    new AiRequestError(
      "model_unavailable",
      404,
      USER_MESSAGES.model_unavailable,
      "No model in the fallback chain was available for this key.",
    )
  );
}
