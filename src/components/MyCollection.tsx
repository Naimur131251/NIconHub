"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  exportManifest,
  exportSprite,
  exportZip,
  type ExportProgress,
} from "@/lib/collection-export";
import { svgToPngBlob, triggerDownload } from "@/lib/download";
import { useFavorites, type SavedIcon } from "@/lib/favorites";
import { licenseBadge, type IconResult } from "@/lib/iconify";
import IconCard from "./IconCard";
import IconDetailModal from "./IconDetailModal";
import { designToSvg, toFileName } from "./creator/model";
import { DESIGNS_EVENT, readDesigns, writeDesigns, type SavedDesign } from "@/lib/designs";
import SyncStatus from "./auth/SyncStatus";
import PublishDialog from "./community/PublishDialog";
import MyPublished from "./community/MyPublished";

export const OPEN_DESIGN_KEY = "niconhub-open-design-v1";

type ExportKind = "sprite" | "json" | "zip";

export default function MyCollection() {
  const router = useRouter();
  const { favorites, remove, clear } = useFavorites();
  const [selected, setSelected] = useState<IconResult | null>(null);
  const [query, setQuery] = useState("");
  const [libraryFilter, setLibraryFilter] = useState("all");
  const [designs, setDesigns] = useState<SavedDesign[]>([]);
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState<SavedDesign | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time localStorage hydration after mount
    setDesigns(readDesigns());
    const sync = () => setDesigns(readDesigns());
    window.addEventListener(DESIGNS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(DESIGNS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const libraries = useMemo(() => {
    const counts = new Map<string, { name: string; count: number }>();
    for (const icon of favorites) {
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
  }, [favorites]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return favorites.filter(
      (icon) =>
        (libraryFilter === "all" || icon.prefix === libraryFilter) &&
        (!q ||
          icon.name.toLowerCase().includes(q) ||
          icon.id.toLowerCase().includes(q) ||
          (icon.collection?.name ?? "").toLowerCase().includes(q)),
    );
  }, [favorites, query, libraryFilter]);

  const runExport = async (kind: ExportKind) => {
    if (favorites.length === 0 || exporting) return;
    setExporting(kind);
    setProgress(null);
    setNotice(null);
    setError(null);
    try {
      if (kind === "json") {
        exportManifest(favorites);
        setNotice(`Manifest exported (${favorites.length} icons).`);
      } else {
        const { failed } =
          kind === "sprite"
            ? await exportSprite(favorites, setProgress)
            : await exportZip(favorites, setProgress);
        setNotice(
          failed.length > 0
            ? `Exported, but ${failed.length} icon(s) could not be fetched: ${failed.join(", ")}`
            : `Exported ${favorites.length} icon(s) as ${kind === "sprite" ? "SVG sprite" : "ZIP"}.`,
        );
      }
    } catch {
      setError("Export failed. Check your connection and try again.");
    } finally {
      setExporting(null);
      setProgress(null);
    }
  };

  const deleteDesign = (id: string) => {
    const next = designs.filter((d) => d.id !== id);
    setDesigns(next);
    writeDesigns(next);
  };

  const openInCreator = (saved: SavedDesign) => {
    try {
      localStorage.setItem(
        OPEN_DESIGN_KEY,
        JSON.stringify({ name: saved.name, design: saved.design }),
      );
    } catch {
      /* ignore */
    }
    router.push("/create");
  };

  const btn =
    "rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-fuchsia-400/60 hover:bg-white/10 disabled:opacity-50";

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pb-20 pt-12 sm:px-6">
      <h1 className="text-4xl font-black tracking-tight text-white">
        ♥ My <span className="text-fuchsia-400">Collection</span>
      </h1>
      <p className="mt-2 max-w-2xl text-slate-400">
        Icons you saved with the heart button, plus icons you created yourself.
      </p>
      <SyncStatus />

      {/* Saved icons */}
      <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white">Saved icons</h2>
          <p className="mt-1 text-sm text-slate-500">
            {favorites.length === 0
              ? "Nothing saved yet"
              : `${visible.length} of ${favorites.length} shown`}
          </p>
        </div>
        {favorites.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} disabled={exporting !== null} onClick={() => runExport("sprite")}>
              {exporting === "sprite" ? "Exporting…" : "⬇ SVG sprite"}
            </button>
            <button type="button" className={btn} disabled={exporting !== null} onClick={() => runExport("zip")}>
              {exporting === "zip" ? "Exporting…" : "⬇ ZIP of SVGs"}
            </button>
            <button type="button" className={btn} disabled={exporting !== null} onClick={() => runExport("json")}>
              ⬇ JSON manifest
            </button>
            <button
              type="button"
              className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
              disabled={exporting !== null}
              onClick={() => {
                if (window.confirm("Remove all saved icons from your collection?")) clear();
              }}
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {progress && (
        <p className="mt-3 text-sm text-slate-400" role="status">
          Fetching icons… {progress.done}/{progress.total}
        </p>
      )}
      {notice && <p className="mt-3 text-sm font-medium text-emerald-300">{notice}</p>}
      {error && <p className="mt-3 text-sm font-medium text-rose-300">{error}</p>}

      {favorites.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-14 text-center">
          <p className="text-4xl" aria-hidden>♡</p>
          <p className="mt-3 text-lg font-bold text-white">Your collection is empty</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
            Tap the heart on any icon while searching and it will be saved here.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 font-bold text-white transition hover:opacity-90"
          >
            Search icons
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter saved icons…"
              aria-label="Filter saved icons"
              className="min-w-56 flex-1 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-fuchsia-400/70 focus:outline-none sm:max-w-sm"
            />
            <select
              value={libraryFilter}
              onChange={(e) => setLibraryFilter(e.target.value)}
              aria-label="Filter by library"
              className="rounded-xl border border-white/15 bg-[#0b1120] px-3 py-2.5 text-sm font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-fuchsia-400"
            >
              <option value="all">All libraries</option>
              {libraries.map((lib) => (
                <option key={lib.value} value={lib.value}>
                  {lib.name} ({lib.count})
                </option>
              ))}
            </select>
          </div>

          {visible.length === 0 ? (
            <p className="mt-8 text-center text-slate-400">
              No saved icons match this filter.
            </p>
          ) : (
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {visible.map((icon) => (
                <SavedIconItem
                  key={icon.id}
                  icon={icon}
                  onSelect={setSelected}
                  onRemove={() => remove(icon.id)}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {/* Own designs */}
      <div className="mt-16 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white">🎨 My created icons</h2>
          <p className="mt-1 text-sm text-slate-500">
            {designs.length === 0
              ? "Designs you save in the creator will appear here"
              : `${designs.length} design(s)`}
          </p>
        </div>
        <Link href="/create" className={btn}>
          Open Icon Creator
        </Link>
      </div>

      {designs.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-12 text-center">
          <p className="text-4xl" aria-hidden>🎨</p>
          <p className="mt-3 text-lg font-bold text-white">No created icons yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
            Create your own unique icon and save it — it will show up here.
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {designs.map((saved) => (
            <li
              key={saved.id}
              className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-5 text-center"
            >
              <span
                className="grid h-16 w-16 place-items-center rounded-xl border border-white/10"
                style={{
                  backgroundImage:
                    "repeating-conic-gradient(rgba(255,255,255,0.06) 0% 25%, rgba(255,255,255,0.02) 0% 50%)",
                  backgroundSize: "16px 16px",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`data:image/svg+xml;utf8,${encodeURIComponent(designToSvg(saved.design, 128))}`}
                  alt={saved.name}
                  width={48}
                  height={48}
                  className="h-12 w-12"
                />
              </span>
              <span className="w-full truncate text-[13px] font-medium text-slate-200">
                {saved.name}
              </span>
              <span className="text-[11px] text-slate-500">
                {new Date(saved.updatedAt).toLocaleDateString()}
              </span>
              <span className="mt-1 flex flex-wrap justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openInCreator(saved)}
                  className="rounded-lg bg-fuchsia-500/15 px-2.5 py-1.5 text-xs font-bold text-fuchsia-200 ring-1 ring-fuchsia-400/40 transition hover:bg-fuchsia-500/25"
                >
                  Open in creator
                </button>
                <button
                  type="button"
                  onClick={() => setPublishing(saved)}
                  className="rounded-lg bg-cyan-500/15 px-2.5 py-1.5 text-xs font-bold text-cyan-200 ring-1 ring-cyan-400/40 transition hover:bg-cyan-500/25"
                >
                  🌍 Publish
                </button>
                <button
                  type="button"
                  aria-label={`Download ${saved.name} as SVG`}
                  onClick={() =>
                    triggerDownload(
                      new Blob([designToSvg(saved.design)], { type: "image/svg+xml" }),
                      `${toFileName(saved.name)}.svg`,
                    )
                  }
                  className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  SVG
                </button>
                <button
                  type="button"
                  aria-label={`Download ${saved.name} as PNG`}
                  onClick={async () => {
                    try {
                      const blob = await svgToPngBlob(designToSvg(saved.design), 512);
                      triggerDownload(blob, `${toFileName(saved.name)}.png`);
                    } catch {
                      setError("PNG export failed. Please try again.");
                    }
                  }}
                  className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  PNG
                </button>
                <button
                  type="button"
                  aria-label={`Delete design ${saved.name}`}
                  onClick={() => {
                    if (window.confirm(`Delete design “${saved.name}”?`)) {
                      deleteDesign(saved.id);
                    }
                  }}
                  className="rounded-lg border border-rose-400/40 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/15"
                >
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <MyPublished />

      {publishing && (
        <PublishDialog
          design={publishing.design}
          defaultTitle={publishing.name}
          returnTo="/collection"
          onClose={() => setPublishing(null)}
        />
      )}

      {selected && (
        <IconDetailModal icon={selected} onClose={() => setSelected(null)} />
      )}
    </section>
  );
}

function SavedIconItem({
  icon,
  onSelect,
  onRemove,
}: {
  icon: SavedIcon;
  onSelect: (icon: IconResult) => void;
  onRemove: () => void;
}) {
  const badge = licenseBadge(icon.collection);
  return (
    <li className="relative">
      <IconCard icon={icon} onSelect={onSelect} />
      <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
        <span
          className={`truncate text-[11px] font-semibold ${
            badge.tone === "free"
              ? "text-emerald-300"
              : badge.tone === "attribution"
                ? "text-amber-300"
                : "text-slate-400"
          }`}
          title={badge.label}
        >
          {badge.label}
        </span>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${icon.name} from collection`}
          className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/15"
        >
          Remove
        </button>
      </div>
    </li>
  );
}
