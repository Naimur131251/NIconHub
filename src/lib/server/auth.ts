import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { getDb, isAuthConfigured } from "./db";

/**
 * Better Auth instance (email + password), created lazily so the site
 * builds and runs as guest-only when auth env vars are missing.
 * Passwords are hashed by Better Auth; session cookies are httpOnly.
 */

type Auth = ReturnType<typeof createAuth>;

function createAuth() {
  return betterAuth({
    database: mongodbAdapter(getDb()),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL || undefined,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    // Google sign-in/register — enabled only when both env vars are set.
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          socialProviders: {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            },
          },
        }
      : {}),
  });
}

let cached: Auth | null = null;

/** The auth instance, or null when accounts are not configured. */
export function getAuth(): Auth | null {
  if (!isAuthConfigured()) return null;
  if (!cached) cached = createAuth();
  return cached;
}

export { isAuthConfigured };
