"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Hides the site header/footer on full-screen editor pages (/create)
 * so the tool gets the whole viewport, like Figma/Penpot.
 */
export default function ChromeGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/create" || pathname?.startsWith("/create/")) return null;
  return <>{children}</>;
}
