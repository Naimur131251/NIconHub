"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  LICENSE_INFO,
  PUBLISHED_CHANGED_EVENT,
  notifyPublishedChanged,
  type PublishedIcon,
} from "@/lib/community";
import { useSession } from "@/lib/auth-client";
import { SvgPreview, checkerStyle } from "./CommunityCard";

/**
 * "My published icons" section for My Collection.
 * Only rendered for signed-in users when the community API is configured.
 */
export default function MyPublished() {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const [icons, setIcons] = useState<PublishedIcon[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/community?mine=1");
      if (!res.ok) {
        setIcons(null); // not configured / not signed in — hide the section
        return;
      }
      const data = (await res.json()) as { icons?: PublishedIcon[] };
      setIcons(Array.isArray(data.icons) ? data.icons : []);
    } catch {
      setIcons(null);
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when signed out
      setIcons(null);
      return;
    }
    void load();
    const onChanged = () => void load();
    window.addEventListener(PUBLISHED_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(PUBLISHED_CHANGED_EVENT, onChanged);
  }, [userId, load]);

  if (!userId || icons === null) return null;

  const unpublish = async (icon: PublishedIcon) => {
    if (!window.confirm(`Unpublish and delete “${icon.title}” from the community?`)) return;
    setError(null);
    try {
      const res = await fetch(`/api/community/${icon.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("delete failed");
      setIcons((prev) => (prev ?? []).filter((i) => i.id !== icon.id));
      notifyPublishedChanged();
    } catch {
      setError("Could not unpublish that icon. Try again.");
    }
  };

  return (
    <>
      <div className="mt-16 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white">🌍 My published icons</h2>
          <p className="mt-1 text-sm text-slate-500">
            {icons.length === 0
              ? "Icons you publish to the community will appear here"
              : `${icons.length} published icon(s)`}
          </p>
        </div>
        <Link
          href="/community"
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-fuchsia-400/60 hover:bg-white/10"
        >
          Open Community gallery
        </Link>
      </div>

      {error && <p className="mt-3 text-sm font-medium text-rose-300">{error}</p>}

      {icons.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-12 text-center">
          <p className="text-4xl" aria-hidden>🌍</p>
          <p className="mt-3 text-lg font-bold text-white">Nothing published yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
            Use the Publish button on one of your created icons above to share it
            with everyone.
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {icons.map((icon) => (
            <li
              key={icon.id}
              className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-5 text-center"
            >
              <span
                className="grid h-16 w-16 place-items-center rounded-xl border border-white/10"
                style={checkerStyle}
              >
                <SvgPreview svg={icon.svg} title={icon.title} size={48} className="h-12 w-12" />
              </span>
              <span className="w-full truncate text-[13px] font-medium text-slate-200">
                {icon.title}
              </span>
              <span className="text-[11px] text-slate-500">
                {LICENSE_INFO[icon.license].badge} · ♥ {icon.likes} · ⬇ {icon.downloads}
              </span>
              {icon.status === "hidden" && (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                  Hidden pending review
                  {typeof icon.reports === "number" ? ` (${icon.reports} reports)` : ""}
                </span>
              )}
              <span className="mt-1 flex flex-wrap justify-center gap-1.5">
                <Link
                  href={`/community/${icon.id}`}
                  className="rounded-lg bg-fuchsia-500/15 px-2.5 py-1.5 text-xs font-bold text-fuchsia-200 ring-1 ring-fuchsia-400/40 transition hover:bg-fuchsia-500/25"
                >
                  View
                </Link>
                <button
                  type="button"
                  onClick={() => void unpublish(icon)}
                  className="rounded-lg border border-rose-400/40 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/15"
                >
                  Unpublish
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
