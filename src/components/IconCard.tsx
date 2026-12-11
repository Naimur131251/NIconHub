"use client";

import { iconSvgUrl, type IconResult } from "@/lib/iconify";

export default function IconCard({
  icon,
  onSelect,
}: {
  icon: IconResult;
  onSelect: (icon: IconResult) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(icon)}
      className="group flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-5 text-center transition hover:-translate-y-0.5 hover:border-fuchsia-400/50 hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
      title={`${icon.id} — click for details`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={iconSvgUrl(icon.prefix, icon.name)}
        alt={icon.name}
        width={36}
        height={36}
        loading="lazy"
        className="h-9 w-9 transition group-hover:scale-110"
      />
      <span className="w-full">
        <span className="block truncate text-[13px] font-medium text-slate-200">
          {icon.name}
        </span>
        <span className="block truncate text-[11px] text-slate-500">
          {icon.collection?.name ?? icon.prefix}
        </span>
      </span>
    </button>
  );
}
