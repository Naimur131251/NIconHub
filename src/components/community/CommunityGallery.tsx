"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  COMMUNITY_CATEGORIES,
  SORT_OPTIONS,
  type CommunitySort,
  type PublishedIcon,
} from "@/lib/community";
import CommunityCard from "./CommunityCard";

type Status = "loading" | "ready" | "not-configured" | "error";

export default function CommunityGallery({
  initialQuery = "",
  initialCategory = "all",
  initialSort = "newest",
}: {
  initialQuery?: string;
  initialCategory?: string;
  initialSort?: CommunitySort;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState<CommunitySort>(initialSort);
  const [icons, setIcons] = useState<PublishedIcon[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<Status>("loading");
  const [loadingMore, setLoadingMore] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 350);
    return () => clearTimeout(t);
  }, [query]);

  const fetchPage = useCallback(
    async (nextPage: number, append: boolean) => {
      const id = ++requestId.current;
      if (append) setLoadingMore(true);
      else setStatus("loading");
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: "24",
        sort,
      });
      if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
      if (category !== "all") params.set("category", category);
      try {
        const res = await fetch(`/api/community?${params}`);
        const data = (await res.json().catch(() => ({}))) as {
          icons?: PublishedIcon[];
          total?: number;
          hasMore?: boolean;
          code?: string;
        };
        if (id !== requestId.current) return;
        if (res.status === 503 && data.code === "AUTH_NOT_CONFIGURED") {
          setStatus("not-configured");
          return;
        }
        if (!res.ok || !Array.isArray(data.icons)) {
          setStatus("error");
          return;
        }
        setIcons((prev) => (append ? [...prev, ...data.icons!] : data.icons!));
        setTotal(data.total ?? data.icons.length);
        setHasMore(Boolean(data.hasMore));
        setPage(nextPage);
        setStatus("ready");
      } catch {
        if (id === requestId.current) setStatus("error");
      } finally {
        if (id === requestId.current) setLoadingMore(false);
      }
    },
    [debouncedQuery, category, sort],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on filter change
    void fetchPage(1, false);
  }, [fetchPage]);

  const select =
    "rounded-xl border border-white/15 bg-[#0b1120] px-3 py-2.5 text-sm font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-fuchsia-400";

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pb-20 pt-12 sm:px-6">
      <h1 className="text-4xl font-black tracking-tight text-white">
        🌍 Community <span className="text-fuchsia-400">Icons</span>
      </h1>
      <p className="mt-2 max-w-2xl text-slate-400">
        Unique icons created and published by NIconHub users. Download them under
        the license shown — or{" "}
        <Link href="/create" className="font-semibold text-fuchsia-300 hover:text-fuchsia-200">
          create and publish your own
        </Link>
        .
      </p>

      <div className="mt-8 flex flex-wrap gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search community icons…"
          aria-label="Search community icons"
          className="min-w-56 flex-1 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-fuchsia-400/70 focus:outline-none sm:max-w-sm"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className={select}
        >
          <option value="all">All categories</option>
          {COMMUNITY_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as CommunitySort)}
          aria-label="Sort icons"
          className={select}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {status === "loading" && (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6" aria-label="Loading community icons">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      )}

      {status === "not-configured" && (
        <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-14 text-center">
          <p className="text-4xl" aria-hidden>🌍</p>
          <p className="mt-3 text-lg font-bold text-white">
            The community gallery is not configured yet
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            Publishing needs accounts and a database on this server. Once they are
            set up, icons published by users will appear here. Meanwhile, you can
            still search every library and create your own icons.
          </p>
          <Link
            href="/create"
            className="mt-5 inline-block rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 font-bold text-white transition hover:opacity-90"
          >
            🎨 Create an icon
          </Link>
        </div>
      )}

      {status === "error" && (
        <div className="mt-8 rounded-3xl border border-rose-400/30 bg-rose-500/[0.06] px-6 py-12 text-center">
          <p className="text-lg font-bold text-white">Could not load community icons</p>
          <p className="mt-1 text-sm text-slate-400">Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => void fetchPage(1, false)}
            className="mt-5 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 font-semibold text-slate-100 transition hover:bg-white/10"
          >
            Retry
          </button>
        </div>
      )}

      {status === "ready" && icons.length === 0 && (
        <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-14 text-center">
          <p className="text-4xl" aria-hidden>🎨</p>
          <p className="mt-3 text-lg font-bold text-white">
            {debouncedQuery || category !== "all"
              ? "No community icons match"
              : "No icons published yet"}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
            {debouncedQuery || category !== "all"
              ? "Try a different search or category."
              : "Be the first — create an icon and publish it for everyone."}
          </p>
          <Link
            href="/create"
            className="mt-5 inline-block rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 font-bold text-white transition hover:opacity-90"
          >
            🎨 Create &amp; publish
          </Link>
        </div>
      )}

      {status === "ready" && icons.length > 0 && (
        <>
          <p className="mt-6 text-sm text-slate-500">
            {total} published icon{total === 1 ? "" : "s"}
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {icons.map((icon) => (
              <CommunityCard key={icon.id} icon={icon} />
            ))}
          </ul>
          {hasMore && (
            <div className="mt-10 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void fetchPage(page + 1, true)}
                className="rounded-xl border border-white/15 bg-white/5 px-6 py-3 font-semibold text-slate-100 transition hover:border-fuchsia-400/60 hover:bg-white/10 disabled:opacity-50"
              >
                {loadingMore ? "Loading…" : "Load more icons"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
