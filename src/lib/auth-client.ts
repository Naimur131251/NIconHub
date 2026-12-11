"use client";

import { createAuthClient } from "better-auth/react";

/** Browser-side Better Auth client (talks to /api/auth/* on this origin). */
export const authClient = createAuthClient();

export const { useSession, signIn, signUp, signOut } = authClient;
