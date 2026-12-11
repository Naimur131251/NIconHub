"use client";

import { useEffect } from "react";

/**
 * Deterrent against casual inspection: blocks the right-click context menu
 * (so "Inspect" doesn't appear) and the common DevTools/view-source
 * shortcuts (F12, Ctrl+Shift+I/J/C, Ctrl+U).
 *
 * This is only a deterrent — DevTools can still be opened from the browser
 * menu, and anything sent to the browser can't truly be hidden.
 */
export default function DisableInspect() {
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const devToolsShortcut =
        e.key === "F12" ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(key)) ||
        ((e.ctrlKey || e.metaKey) && key === "u");
      if (devToolsShortcut) e.preventDefault();
    };
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);
  return null;
}
