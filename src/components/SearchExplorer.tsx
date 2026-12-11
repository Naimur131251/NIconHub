"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  detectStyle,
  POPULAR_SEARCHES,
  type IconResult,
  type IconStyle,
} from "@/lib/iconify";
import IconCard from "./IconCard";
import IconDetailModal from "./IconDetailModal";

type StyleFilter = "all" | IconStyle;

const STYLE_LABELS: { value: StyleFilter; label: string }[] = [
  { value: "all", label: "All styles" },
  { value: "outline", label: "Outline" },
  { value: "filled", label: "Filled" },
  { value: "duotone", label: "Duotone" },
  { value: "regular", label: "Regular" },
];

export default function SearchExplorer({
  initialQuery = "",
  initialPrefix = "",
}: {
  initialQuery?: string;
  initialPrefix?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [prefix, setPrefix] = useState(initialPrefix);
  const [icons, setIcons] = useState<IconResult[]>([]);
  const [total, setTotal] = useState(0);
  const [heading, setHeading] = useState("Popular icons");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<IconResult | null>(null);
  const [libraryFilter, setLibraryFilter] = useState("all");
  const [styleFilter, setStyleFilter] = useState<StyleFilter>("all");
  const [displayCount, setDisplayCount] = useState(96);
  const [canLoadMore, setCanLoadMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [capped, setCapped] = useState(false);
  const requestSeq = useRef(0);
  // Load-more bookkeeping: search mode may need library-batch searches
  // because Iconify caps one search window at 128 results.
  const moreRef = useRef<{
    mode: "search" | "browse" | "popular";
    capped: boolean;
    batchIndex: number;
    allPrefixes: string[] | null;
  }>({ mode: "popular", capped: false, batchIndex: 0, allPrefixes: null });

  const load = useCallback(async (q: string, p: string) => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    setLibraryFilter("all");
    setStyleFilter("all");
    setDisplayCount(96);
    setCanLoadMore(false);
    setLoadMoreError(null);
    setCapped(false);
    moreRef.current = { mode: "popular", capped: false, batchIndex: 0, allPrefixes: null };
    try {
      let nextIcons: IconResult[] = [];
      let nextTotal = 0;
      let nextHeading = "Popular icons";

      if (q.trim()) {
        const params = new URLSearchParams({ q: q.trim() });
        if (p) params.set("prefix", p);
        const res = await fetch(`/api/search?${params}`);
        if (!res.ok) throw new Error("search");
        const data = await res.json();
        nextIcons = data.icons ?? [];
        nextTotal = data.total ?? nextIcons.length;
        moreRef.current.mode = "search";
        moreRef.current.capped = Boolean(data.capped);
        setCapped(Boolean(data.capped));
        nextHeading = p
          ? `“${q.trim()}” in ${nextIcons[0]?.collection?.name ?? p}`
          : `Results for “${q.trim()}”`;
      } else if (p) {
        const res = await fetch(
          `/api/collection?prefix=${encodeURIComponent(p)}&start=0&limit=240`,
        );
        if (!res.ok) throw new Error("collection");
        const data = await res.json();
        nextIcons = data.icons ?? [];
        nextTotal = data.total ?? nextIcons.length;
        moreRef.current.mode = "browse";
        nextHeading = `Browsing ${data.collection?.name ?? p}`;
      } else {
        // Curated popular mix so the home page is never empty.
        const terms = ["home", "heart", "user", "settings", "download", "cart"];
        const responses = await Promise.all(
          terms.map(async (term) => {
            const res = await fetch(`/api/search?q=${term}`);
            if (!res.ok) throw new Error("popular");
            const data = await res.json();
            return (data.icons ?? []).slice(0, 10) as IconResult[];
          }),
        );
        const seen = new Set<string>();
        for (let i = 0; i < 10; i++) {
          for (const list of responses) {
            const icon = list[i];
            if (icon && !seen.has(icon.id)) {
              seen.add(icon.id);
              nextIcons.push(icon);
            }
          }
        }
        nextTotal = nextIcons.length;
      }

      if (seq !== requestSeq.current) return; // a newer request won
      setIcons(nextIcons);
      setTotal(nextTotal);
      setHeading(nextHeading);
      setCanLoadMore(
        nextIcons.length > 96 ||
          (moreRef.current.mode === "browse" && nextIcons.length < nextTotal) ||
          (moreRef.current.capped && !p),
      );
    } catch {
      if (seq !== requestSeq.current) return;
      setIcons([]);
      setError("Could not load icons. Check your connection and try again.");
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, []);

  // Search-as-you-type with debounce (also covers the initial load).
  useEffect(() => {
    const timer = setTimeout(() => load(query, prefix), query ? 350 : 0);
    return () => clearTimeout(timer);
  }, [query, prefix, load]);

  const libraries = useMemo(() => {
    const counts = new Map<string, { name: string; count: number }>();
    for (const icon of icons) {
      const entry = counts.get(icon.prefix) ?? {
        name: icon.collection?.name ?? icon.prefix,
        count: 0,
      };
      entry.count += 1;
      counts.set(icon.prefix, entry);
    }
    return [...counts.entries()]
      .map(([value, v]) => ({ value, ...v }))
      .sort((a, b) => b.count - a.count);
  }, [icons]);

  const visible = useMemo(
    () =>
      icons.filter(
        (icon) =>
          (libraryFilter === "all" || icon.prefix === libraryFilter) &&
          (styleFilter === "all" || detectStyle(icon.name) === styleFilter),
      ),
    [icons, libraryFilter, styleFilter],
  );
  const displayed = visible.slice(0, displayCount);

  const loadMore = async () => {
    setLoadMoreError(null);
    // Still have loaded-but-hidden icons: just reveal the next page.
    if (displayCount < visible.length) {
      setDisplayCount((n) => n + 96);
      if (displayCount + 96 >= visible.length && !moreFetchable()) {
        setCanLoadMore(false);
      }
      return;
    }
    if (!moreFetchable()) {
      setCanLoadMore(false);
      return;
    }
    setLoadingMore(true);
    try {
      const added = await fetchMore();
      setDisplayCount((n) => n + 96);
      if (added === 0) setCanLoadMore(false);
    } catch {
      setLoadMoreError("Could not load more icons. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const moreFetchable = () => {
    const m = moreRef.current;
    if (m.mode === "browse") return icons.length < total;
    if (m.mode === "search" && m.capped && !prefix) {
      return !m.allPrefixes || m.batchIndex * 48 < m.allPrefixes.length;
    }
    return false;
  };

  /** Fetch the next chunk; returns how many new icons were appended. */
  const fetchMore = async (): Promise<number> => {
    const m = moreRef.current;
    if (m.mode === "browse") {
      const res = await fetch(
        `/api/collection?prefix=${encodeURIComponent(prefix)}&start=${icons.length}&limit=240`,
      );
      if (!res.ok) throw new Error("collection");
      const data = await res.json();
      const next: IconResult[] = data.icons ?? [];
      setIcons((cur) => [...cur, ...next]);
      setTotal(data.total ?? total);
      if (icons.length + next.length >= (data.total ?? 0)) setCanLoadMore(false);
      return next.length;
    }
    // Search beyond Iconify's 128 cap: search library batches and merge.
    let allPrefixes = m.allPrefixes;
    if (!allPrefixes) {
      const res = await fetch("/api/collections");
      if (!res.ok) throw new Error("collections");
      const data = await res.json();
      allPrefixes = (data.collections ?? []).map(
        (c: { prefix: string }) => c.prefix,
      ) as string[];
      m.allPrefixes = allPrefixes;
    }
    const seen = new Set(icons.map((i) => i.id));
    const fresh: IconResult[] = [];
    while (fresh.length < 48 && m.batchIndex * 48 < allPrefixes.length) {
      const batch = allPrefixes.slice(m.batchIndex * 48, m.batchIndex * 48 + 48);
      m.batchIndex += 1;
      const params = new URLSearchParams({
        q: query.trim(),
        prefixes: batch.join(","),
        limit: "128",
      });
      const res = await fetch(`/api/search?${params}`);
      if (!res.ok) throw new Error("search");
      const data = await res.json();
      for (const icon of (data.icons ?? []) as IconResult[]) {
        if (!seen.has(icon.id)) {
          seen.add(icon.id);
          fresh.push(icon);
        }
      }
    }
    if (fresh.length > 0) {
      setIcons((cur) => [...cur, ...fresh]);
      setTotal((t) => Math.max(t, icons.length + fresh.length));
    }
    if (m.batchIndex * 48 >= allPrefixes.length) {
      setTotal(icons.length + fresh.length);
      if (fresh.length === 0) setCanLoadMore(false);
    }
    return fresh.length;
  };

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6">
      {/* Search box */}
      <form
        className="mx-auto -mt-2 max-w-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          load(query, prefix);
        }}
      >
        <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] p-2 shadow-2xl shadow-black/40 focus-within:border-fuchsia-400/70">
          <span aria-hidden className="pl-3 text-xl text-slate-400">
            🔍
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              prefix ? "Search inside this library…" : "Search 590,000+ icons — try “home”"
            }
            aria-label="Search icons"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-white placeholder:text-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="rounded-full px-2.5 py-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          )}
          <button
            type="submit"
            className="shrink-0 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 sm:px-5 font-bold text-white transition hover:opacity-90"
          >
            Search
          </button>
        </div>
      </form>

      {/* Popular chips */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <span className="text-sm text-slate-500">Popular:</span>
        {POPULAR_SEARCHES.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => setQuery(term)}
            className={`rounded-full border px-3.5 py-2 text-sm font-medium transition ${
              query === term
                ? "border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200"
                : "border-white/15 bg-white/5 text-slate-300 hover:border-white/40 hover:text-white"
            }`}
          >
            {term}
          </button>
        ))}
      </div>

      {prefix && (
        <div className="mt-5 flex justify-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-cyan-500/15 px-4 py-1.5 text-sm font-medium text-cyan-200 ring-1 ring-cyan-400/30">
            Library: {icons[0]?.collection?.name ?? prefix}
            <button
              type="button"
              onClick={() => setPrefix("")}
              aria-label="Clear library filter"
              className="rounded-full px-1 transition hover:bg-white/10"
            >
              ✕
            </button>
          </span>
        </div>
      )}

      {/* Heading + filters */}
      <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white">{heading}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {loading
              ? "Loading…"
              : `${displayed.length.toLocaleString()} shown${
                  total > displayed.length
                    ? ` · ${total.toLocaleString()}${
                        capped
                          ? "+"
                          : ""
                      } total`
                    : ""
                }`}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="sr-only" htmlFor="library-filter">
            Filter by library
          </label>
          <select
            id="library-filter"
            value={libraryFilter}
            onChange={(e) => setLibraryFilter(e.target.value)}
            className="max-w-full flex-1 rounded-xl border border-white/15 bg-[#0b1120] px-3 py-2.5 text-sm sm:flex-none font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-fuchsia-400"
          >
            <option value="all">All libraries</option>
            {libraries.map((lib) => (
              <option key={lib.value} value={lib.value}>
                {lib.name} ({lib.count})
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-1.5">
            {STYLE_LABELS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => setStyleFilter(value)}
                className={`rounded-full px-3 py-2 text-[13px] font-medium transition ${
                  styleFilter === value
                    ? "bg-white text-slate-900"
                    : "border border-white/15 text-slate-300 hover:border-white/40 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8" aria-label="Loading icons">
          {Array.from({ length: 32 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
          ))}
        </div>
      ) : error ? (
        <div className="mt-6 rounded-3xl border border-rose-400/30 bg-rose-500/10 px-6 py-14 text-center">
          <p className="text-4xl" aria-hidden>⚠️</p>
          <p className="mt-3 font-semibold text-rose-200">{error}</p>
          <button
            type="button"
            onClick={() => load(query, prefix)}
            className="mt-5 rounded-xl bg-rose-500 px-5 py-2.5 font-bold text-white transition hover:bg-rose-400"
          >
            Try again
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-14 text-center">
          <p className="text-4xl" aria-hidden>🕳️</p>
          <p className="mt-3 text-lg font-bold text-white">No icons found</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
            {icons.length > 0
              ? "No icons match the current filters. Try another library or style."
              : `Nothing matched “${query}”. Try a simpler word like “home”, “user” or “arrow”.`}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {displayed.map((icon) => (
              <IconCard key={icon.id} icon={icon} onSelect={setSelected} />
            ))}
          </div>
          {(canLoadMore || loadingMore) && (
            <div className="mt-10 text-center">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="rounded-2xl border border-fuchsia-400/50 bg-fuchsia-500/10 px-8 py-3 font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/20 disabled:opacity-50"
              >
                {loadingMore ? "Loading more…" : "Load more icons"}
              </button>
              {loadMoreError && (
                <p className="mt-3 text-sm font-medium text-rose-300">{loadMoreError}</p>
              )}
            </div>
          )}
        </>
      )}

      {selected && (
        <IconDetailModal icon={selected} onClose={() => setSelected(null)} />
      )}
    </section>
  );
}
