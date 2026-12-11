"use client";

import type { Design } from "@/components/creator/model";

export interface SavedDesign {
  id: string;
  name: string;
  updatedAt: number;
  design: Design;
}

export const DESIGNS_KEY = "niconhub-designs-v1";
export const DESIGNS_EVENT = "niconhub-designs-changed";

export function readDesigns(): SavedDesign[] {
  try {
    const raw = localStorage.getItem(DESIGNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedDesign[];
    return Array.isArray(parsed)
      ? parsed.filter(
          (d) => d && typeof d.id === "string" && d.design && Array.isArray(d.design.elements),
        )
      : [];
  } catch {
    return [];
  }
}

export function writeDesigns(list: SavedDesign[]) {
  try {
    localStorage.setItem(DESIGNS_KEY, JSON.stringify(list));
  } catch {
    /* storage full / unavailable — keep UI state anyway */
  }
  window.dispatchEvent(new CustomEvent(DESIGNS_EVENT));
}
