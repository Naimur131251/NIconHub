"use client";

import { useEffect } from "react";
import { licenseBadge, type IconResult } from "@/lib/iconify";
import IconActions from "./IconActions";

export function LicenseBadge({ icon }: { icon: IconResult }) {
  const badge = licenseBadge(icon.collection);
  const badgeClass =
    badge.tone === "free"
      ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
      : badge.tone === "attribution"
        ? "bg-amber-500/15 text-amber-300 ring-amber-400/30"
        : "bg-slate-500/15 text-slate-300 ring-slate-400/30";
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${badgeClass}`}>
      {badge.label}
    </span>
  );
}

export default function IconDetailModal({
  icon,
  onClose,
}: {
  icon: IconResult;
  onClose: () => void;
}) {
  const meta = icon.collection;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${icon.name} details`}
    >
      <div
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0b1120] p-4 sm:p-6 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-extrabold text-white">{icon.name}</h2>
            <p className="mt-1 text-sm text-slate-400">
              {meta?.name ?? icon.prefix}
              {meta?.category ? ` · ${meta.category}` : ""}
              {meta?.author?.name ? ` · by ${meta.author.name}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <LicenseBadge icon={icon} />
          {meta?.license?.url && (
            <a
              href={meta.license.url}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-cyan-300 underline-offset-2 hover:underline"
            >
              Read license
            </a>
          )}
          <span className="break-all text-xs text-slate-500">{icon.id}</span>
        </div>

        <div className="mt-5">
          <IconActions icon={icon} />
        </div>

        <p className="mt-5 text-xs leading-relaxed text-slate-500">
          This icon belongs to {meta?.author?.name ?? "its original author"} (
          {meta?.name ?? icon.prefix}). Use it under the license shown above; the
          info button opens the original source.
        </p>
      </div>
    </div>
  );
}
