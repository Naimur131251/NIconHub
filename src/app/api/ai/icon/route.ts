import { NextRequest, NextResponse } from "next/server";
import {
  AI_SYSTEM_GENERATE,
  AI_SYSTEM_META,
  AI_SYSTEM_REMIX,
  AiNotConfiguredError,
  AiRequestError,
  callGemini,
  parseAiJson,
  sanitizeAiElements,
  sanitizeAiMeta,
} from "@/lib/server/ai-icon";

/**
 * AI icon assistant for the Icon Creator (Google Gemini free tier).
 * POST /api/ai/icon
 *   { mode: "generate", prompt, style? }         -> { elements }
 *   { mode: "remix", prompt, elements }          -> { elements }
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
    elements?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const mode = body.mode ?? "generate";
  if (!["generate", "remix", "meta"].includes(mode)) {
    return NextResponse.json(
      {
        error: "Unknown mode.",
        detail:
          'Expected {"mode":"generate"|"remix"|"meta","prompt":"...","style":"minimal","elements":[...]}',
      },
      { status: 400 },
    );
  }
  const style = String(body.style ?? "").trim().slice(0, 40);
  const prompt = String(body.prompt ?? "").trim().slice(0, 500);
  // Element summary coming back from the editor (remix/meta): sanitize it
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
      );
      const meta = sanitizeAiMeta(parseAiJson(text));
      if (!meta) throw new Error("AI returned an unusable suggestion");
      return NextResponse.json(meta);
    }

    if (mode === "remix") {
      if (!current.length) {
        return NextResponse.json(
          { error: "Select a board or some elements first, then remix." },
          { status: 400 },
        );
      }
      const instruction =
        prompt || "Make it cleaner, more modern and more balanced.";
      const text = await callGemini(
        AI_SYSTEM_REMIX,
        `Instruction: ${instruction}\nCurrent elements: ${JSON.stringify(current)}`,
      );
      const elements = sanitizeAiElements(parseAiJson(text));
      if (!elements.length) throw new Error("AI returned no usable shapes");
      return NextResponse.json({ elements });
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
      `Design an icon: ${prompt}${style ? `\nStyle: ${style}` : ""}`,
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
