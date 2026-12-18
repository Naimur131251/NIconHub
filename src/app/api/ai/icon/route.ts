import { NextRequest, NextResponse } from "next/server";
import {
  AI_SYSTEM_GENERATE,
  AI_SYSTEM_META,
  AiNotConfiguredError,
  AiRequestError,
  aiStyleRules,
  callGemini,
  parseAiJson,
  sanitizeAiElements,
  sanitizeAiMeta,
} from "@/lib/server/ai-icon";

/**
 * AI icon assistant for the Icon Creator (Google Gemini free tier).
 * POST /api/ai/icon
 *   { mode: "generate", prompt, style?, model? } -> { elements }
 *   { mode: "meta", elements }                   -> { title, tags, category }
 * Without GEMINI_API_KEY: 503 { code: "AI_NOT_CONFIGURED" } and the
 * editor shows a friendly in-app notice. The key never leaves the server.
 */

// Basic per-IP rate limit (in-memory; resets on redeploy — enough to stop
// casual abuse of the free Gemini quota).
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) {
    hits.set(ip, list);
    return true;
  }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return false;
}

const NOT_CONFIGURED = {
  code: "AI_NOT_CONFIGURED",
  error:
    "AI is not configured yet. Add a free GEMINI_API_KEY (from aistudio.google.com) to .env.local / Vercel env to enable it.",
};

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many AI requests — wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: {
    mode?: string;
    prompt?: string;
    style?: string;
    model?: string;
    elements?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const mode = body.mode ?? "generate";
  if (!["generate", "meta"].includes(mode)) {
    return NextResponse.json(
      {
        error: "Unknown mode.",
        detail:
          'Expected {"mode":"generate"|"meta","prompt":"...","style":"rich","model":"auto","elements":[...]}',
      },
      { status: 400 },
    );
  }
  const style = String(body.style ?? "").trim().slice(0, 40);
  // User-picked model; validated against the server allowlist inside
  // callGemini — anything else is ignored (Auto chain).
  const model = String(body.model ?? "").trim().slice(0, 60) || undefined;
  const prompt = String(body.prompt ?? "").trim().slice(0, 500);
  // Element summary coming back from the editor (meta): sanitize it
  // the same way as model output so nothing unexpected reaches the prompt.
  const current = sanitizeAiElements(body.elements);

  try {
    if (mode === "meta") {
      if (!current.length) {
        return NextResponse.json(
          { error: "Draw something first, then ask AI for a name." },
          { status: 400 },
        );
      }
      const text = await callGemini(
        AI_SYSTEM_META,
        `Icon elements: ${JSON.stringify(current)}`,
        model,
      );
      const meta = sanitizeAiMeta(parseAiJson(text));
      if (!meta) throw new Error("AI returned an unusable suggestion");
      return NextResponse.json(meta);
    }

    // generate
    if (prompt.length < 2) {
      return NextResponse.json(
        { error: "Describe the icon first, e.g. “rocket badge, purple”." },
        { status: 400 },
      );
    }
    const text = await callGemini(
      AI_SYSTEM_GENERATE,
      `Design an icon: ${prompt}\n${aiStyleRules(style)}\nMake it the most delightful version of this idea — not the first obvious pictogram.`,
      model,
    );
    const elements = sanitizeAiElements(parseAiJson(text));
    if (!elements.length) throw new Error("AI returned no usable shapes");
    return NextResponse.json({ elements });
  } catch (err) {
    if (err instanceof AiNotConfiguredError) {
      return NextResponse.json(NOT_CONFIGURED, { status: 503 });
    }
    console.error("[ai/icon]", err);
    if (err instanceof AiRequestError) {
      // Distinct code + Google's sanitized status/message in `detail`
      // (never the key) so the failure is diagnosable from the response.
      return NextResponse.json(
        {
          code: `AI_${err.kind.toUpperCase()}`,
          error: err.message,
          detail: err.detail || undefined,
        },
        { status: err.kind === "quota" ? 429 : 502 },
      );
    }
    return NextResponse.json(
      {
        code: "AI_UPSTREAM",
        error: "AI request failed. Please try again in a moment.",
        detail:
          err instanceof Error
            ? err.message.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[key]").slice(0, 300)
            : undefined,
      },
      { status: 502 },
    );
  }
}
