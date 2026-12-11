"use client";

import { useFavorites } from "@/lib/favorites";
import { iconSvgUrl, type IconResult } from "@/lib/iconify";

export default function IconCard({
  icon,
  onSelect,
}: {
  icon: IconResult;
  onSelect: (icon: IconResult) => void;
}) {
  const { isFavorite, toggle } = useFavorites();
  const favorite = isFavorite(icon.id);

  return (
    <div className="group relative rounded-2xl border border-white/10 bg-white/[0.03] transition hover:-translate-y-0.5 hover:border-fuchsia-400/50 hover:bg-white/[0.06]">
      <button
        type="button"
        onClick={() => onSelect(icon)}
        className="flex w-full flex-col items-center gap-3 rounded-2xl px-3 py-5 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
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
      <button
        type="button"
        aria-pressed={favorite}
        aria-label={
          favorite
            ? `Remove ${icon.name} from my collection`
            : `Save ${icon.name} to my collection`
        }
        title={favorite ? "Remove from collection" : "Save to collection"}
        onClick={() => toggle(icon)}
        className={`absolute right-1.5 top-1.5 grid h-9 w-9 place-items-center rounded-full text-base transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
          favorite
            ? "bg-rose-500/20 text-rose-400 opacity-100"
            : "text-slate-400 opacity-0 hover:bg-white/10 hover:text-rose-300 focus:opacity-100 group-hover:opacity-100 max-lg:opacity-60"
        }`}
      >
        {favorite ? "♥" : "♡"}
      </button>
    </div>
  );
}
