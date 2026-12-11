import { NextResponse, type NextRequest } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/server/auth";

function notConfigured() {
  return NextResponse.json(
    {
      error:
        "Accounts are not configured on this server yet (MONGODB_URI / BETTER_AUTH_SECRET missing).",
      code: "AUTH_NOT_CONFIGURED",
    },
    { status: 503 },
  );
}

export async function GET(req: NextRequest) {
  const auth = getAuth();
  if (!auth) return notConfigured();
  return toNextJsHandler(auth).GET(req);
}

export async function POST(req: NextRequest) {
  const auth = getAuth();
  if (!auth) return notConfigured();
  return toNextJsHandler(auth).POST(req);
}
