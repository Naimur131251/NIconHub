"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { iconSvgUrl, licenseBadge, type CollectionMeta } from "@/lib/iconify";

export type CollectionEntry = CollectionMeta & { prefix: string };

export default function CollectionsExplorer({
  collections,
}: {
  collections: CollectionEntry[];
}) {
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("all");

  const categories = useMemo(
    () =>
      [...new Set(collections.map((c) => c.category).filter(Boolean) as string[])].sort(),
    [collections],
  );

  const visible = useMemo(() => {
    const t = term.trim().toLowerCase();
    return collections.filter(
      (c) =>
        (category === "all" || c.category === category) &&
        (!t ||
          c.name.toLowerCase().includes(t) ||
          c.prefix.toLowerCase().includes(t) ||
          (c.author?.name ?? "").toLowerCase().includes(t)),
    );
  }, [collections, term, category]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 basis-56 items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-1 focus-within:border-fuchsia-400/70">
          <span aria-hidden className="text-slate-400">🔍</span>
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search libraries…"
            aria-label="Search libraries"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-white placeholder:text-slate-500 focus:outline-none"
          />
        </div>
        <label className="sr-only" htmlFor="category-filter">
          Filter by category
        </label>
        <select
          id="category-filter"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="max-w-full flex-1 rounded-xl border border-white/15 bg-[#0b1120] px-3 py-2.5 sm:flex-none text-sm font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-fuchsia-400"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <p className="mt-4 text-sm text-slate-500">
        {visible.length.toLocaleString()} of {collections.length.toLocaleString()} libraries
      </p>

      {visible.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-14 text-center">
          <p className="text-4xl" aria-hidden>🕳️</p>
          <p className="mt-3 text-lg font-bold text-white">No libraries found</p>
          <p className="mt-1 text-sm text-slate-400">Try a different search or category.</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((c) => {
            const badge = licenseBadge(c);
            return (
              <Link
                key={c.prefix}
                href={`/?prefix=${encodeURIComponent(c.prefix)}`}
                className="group rounded-3xl border border-white/10 bg-white/[0.03] p-5 transition hover:-translate-y-0.5 hover:border-fuchsia-400/50 hover:bg-white/[0.06]"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words font-extrabold text-white group-hover:text-fuchsia-200">
                    {c.name}
                  </h3>
                  <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-slate-200">
                    {(c.total ?? 0).toLocaleString()} icons
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-400">
                  {c.author?.name ?? "Unknown author"}
                  {c.category ? ` · ${c.category}` : ""}
                </p>
                <span
                  className={`mt-3 inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${
                    badge.tone === "free"
                      ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
                      : badge.tone === "attribution"
                        ? "bg-amber-500/15 text-amber-300 ring-amber-400/30"
                        : "bg-slate-500/15 text-slate-300 ring-slate-400/30"
                  }`}
                >
                  {badge.label}
                </span>
                {c.samples && c.samples.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t sm:gap-3 border-white/10 pt-4">
                    {c.samples.slice(0, 6).map((sample) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={sample}
                        src={iconSvgUrl(c.prefix, sample)}
                        alt=""
                        width={24}
                        height={24}
                        loading="lazy"
                        className="h-6 w-6"
                      />
                    ))}
                    <span className="ml-auto text-sm font-semibold text-cyan-300">
                      Browse →
                    </span>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
