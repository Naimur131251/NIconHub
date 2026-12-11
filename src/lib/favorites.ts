"use client";

import { useCallback, useEffect, useState } from "react";
import type { IconResult } from "./iconify";

export interface SavedIcon extends IconResult {
  savedAt: number;
}

export const FAVORITES_KEY = "niconhub-favorites-v1";
export const FAVORITES_EVENT = "niconhub-favorites-changed";
const EVENT = FAVORITES_EVENT;

export function readFavorites(): SavedIcon[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedIcon[];
    return Array.isArray(parsed)
      ? parsed.filter((i) => i && typeof i.id === "string" && i.prefix && i.name)
      : [];
  } catch {
    return [];
  }
}

export function writeFavorites(list: SavedIcon[]) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
  } catch {
    /* storage full / unavailable — keep UI state anyway */
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function toggleFavorite(icon: IconResult): boolean {
  const list = readFavorites();
  const exists = list.some((i) => i.id === icon.id);
  writeFavorites(
    exists
      ? list.filter((i) => i.id !== icon.id)
      : [{ ...icon, savedAt: Date.now() }, ...list],
  );
  return !exists;
}

export function removeFavorite(id: string) {
  writeFavorites(readFavorites().filter((i) => i.id !== id));
}

export function clearFavorites() {
  writeFavorites([]);
}

/** Live favorites state: syncs across components, tabs, and the header badge. */
export function useFavorites() {
  const [favorites, setFavorites] = useState<SavedIcon[]>([]);

  useEffect(() => {
    const sync = () => setFavorites(readFavorites());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isFavorite = useCallback(
    (id: string) => favorites.some((i) => i.id === id),
    [favorites],
  );
  const toggle = useCallback((icon: IconResult) => toggleFavorite(icon), []);
  const remove = useCallback((id: string) => removeFavorite(id), []);
  const clear = useCallback(() => clearFavorites(), []);

  return { favorites, count: favorites.length, isFavorite, toggle, remove, clear };
}
