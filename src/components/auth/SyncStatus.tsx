"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/auth-client";
import { getSyncState, SYNC_STATE_EVENT, type SyncState } from "@/lib/sync";

/** Small line on My Collection explaining where the collection is stored. */
export default function SyncStatus() {
  const { data: session, isPending } = useSession();
  const [syncState, setSyncState] = useState<SyncState>(() => getSyncState());

  useEffect(() => {
    const onChange = (e: Event) =>
      setSyncState((e as CustomEvent<SyncState>).detail);
    window.addEventListener(SYNC_STATE_EVENT, onChange);
    return () => window.removeEventListener(SYNC_STATE_EVENT, onChange);
  }, []);

  if (isPending) return null;

  if (!session?.user) {
    return (
      <p className="mt-3 inline-block rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-400">
        Saved in this browser only —{" "}
        <Link href="/login?next=/collection" className="font-semibold text-fuchsia-300 hover:underline">
          log in
        </Link>{" "}
        to sync your collection across devices.
      </p>
    );
  }

  const text =
    syncState === "syncing"
      ? "☁ Syncing to your account…"
      : syncState === "error"
        ? "⚠ Sync failed — your collection is still saved in this browser and will retry on the next change."
        : "☁ Synced to your account — your collection follows you across devices.";

  return (
    <p className="mt-3 inline-block rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-200">
      {text}
    </p>
  );
}
