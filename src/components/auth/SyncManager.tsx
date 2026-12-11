"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/auth-client";
import { setSyncUser } from "@/lib/sync";

/** Watches the session and drives cloud sync. Renders nothing. */
export default function SyncManager() {
  const { data: session } = useSession();
  const userId = session?.user?.id ?? null;

  useEffect(() => {
    void setSyncUser(userId);
  }, [userId]);

  return null;
}
