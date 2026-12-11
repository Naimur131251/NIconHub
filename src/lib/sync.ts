"use client";

import {
  FAVORITES_EVENT,
  readFavorites,
  writeFavorites,
  type SavedIcon,
} from "./favorites";
import {
  DESIGNS_EVENT,
  readDesigns,
  writeDesigns,
  type SavedDesign,
} from "./designs";

/**
 * Cloud sync for favorites + creator designs (Phase 4).
 *
 * localStorage stays the offline cache and the UI's source of truth.
 * When a user is signed in:
 *  - on login, server + local are MERGED (union; nothing is lost) and the
 *    merged result is written back to both sides;
 *  - later local changes are debounce-saved to the server.
 */

export type SyncState =
  | "guest" // not signed in (or accounts not configured)
  | "syncing"
  | "synced"
  | "error";

export const SYNC_STATE_EVENT = "niconhub-sync-state";
let state: SyncState = "guest";

export function getSyncState(): SyncState {
  return state;
}

function setState(next: SyncState) {
  state = next;
  window.dispatchEvent(new CustomEvent(SYNC_STATE_EVENT, { detail: next }));
}

function mergeFavorites(local: SavedIcon[], server: SavedIcon[]): SavedIcon[] {
  const byId = new Map<string, SavedIcon>();
  for (const icon of [...server, ...local]) {
    const existing = byId.get(icon.id);
    if (!existing || (icon.savedAt ?? 0) > (existing.savedAt ?? 0)) {
      byId.set(icon.id, icon);
    }
  }
  return [...byId.values()].sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
}

function mergeDesigns(local: SavedDesign[], server: SavedDesign[]): SavedDesign[] {
  const byId = new Map<string, SavedDesign>();
  for (const design of [...server, ...local]) {
    const existing = byId.get(design.id);
    if (!existing || (design.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
      byId.set(design.id, design);
    }
  }
  return [...byId.values()].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`${url} failed: ${res.status}`);
  return (await res.json()) as T;
}

let activeUserId: string | null = null;
let applyingRemote = false;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let listenersBound = false;

async function pushAll(): Promise<void> {
  if (!activeUserId) return;
  setState("syncing");
  try {
    await Promise.all([
      fetchJson("/api/me/favorites", {
        method: "PUT",
        body: JSON.stringify({ favorites: readFavorites() }),
      }),
      fetchJson("/api/me/designs", {
        method: "PUT",
        body: JSON.stringify({ designs: readDesigns() }),
      }),
    ]);
    setState("synced");
  } catch {
    setState("error");
  }
}

function schedulePush() {
  if (!activeUserId || applyingRemote) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => void pushAll(), 1200);
}

function bindListeners() {
  if (listenersBound) return;
  listenersBound = true;
  window.addEventListener(FAVORITES_EVENT, schedulePush);
  window.addEventListener(DESIGNS_EVENT, schedulePush);
}

/** Call when the signed-in user changes (null = guest / signed out). */
export async function setSyncUser(userId: string | null): Promise<void> {
  if (userId === activeUserId) return;
  activeUserId = userId;
  if (!userId) {
    setState("guest");
    return;
  }
  bindListeners();
  setState("syncing");
  try {
    const [fav, des] = await Promise.all([
      fetchJson<{ favorites: SavedIcon[] }>("/api/me/favorites"),
      fetchJson<{ designs: SavedDesign[] }>("/api/me/designs"),
    ]);
    if (activeUserId !== userId) return; // user changed mid-flight
    const mergedFavorites = mergeFavorites(readFavorites(), fav.favorites ?? []);
    const mergedDesigns = mergeDesigns(readDesigns(), des.designs ?? []);
    applyingRemote = true;
    try {
      writeFavorites(mergedFavorites);
      writeDesigns(mergedDesigns);
    } finally {
      applyingRemote = false;
    }
    await pushAll(); // upload the merged union so local items reach the server
  } catch {
    if (activeUserId === userId) setState("error");
  }
}
