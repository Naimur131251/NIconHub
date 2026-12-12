"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useFavorites } from "@/lib/favorites";
import { fetchIconSvg, svgToPngBlob, triggerDownload } from "@/lib/download";
import {
  iconSourceUrl,
  iconSvgUrl,
  svgToJsx,
  toComponentName,
  type IconResult,
} from "@/lib/iconify";

const PRESET_COLORS = ["#ffffff", "#0f172a", "#e11d48", "#f59e0b", "#22c55e", "#06b6d4", "#8b5cf6", "#ec4899"];

/**
 * Customize (color/size) + copy/download/info/favorite/share actions for one
 * icon. Shared by the detail modal and the shareable /icon/[prefix]/[name] page.
 */
export default function IconActions({
  icon,
  showOpenPage = true,
}: {
  icon: IconResult;
  showOpenPage?: boolean;
}) {
  const [color, setColor] = useState("#ffffff");
  const [size, setSize] = useState(96);
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { isFavorite, toggle } = useFavorites();
  const favorite = isFavorite(icon.id);
  const meta = icon.collection;

  const fetchSvg = useCallback(
    () => fetchIconSvg(icon.id, color),
    [icon.id, color],
  );

  const flash = (label: string) => {
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const copySvg = () =>
    run("copy-svg", async () => {
      await navigator.clipboard.writeText(await fetchSvg());
      flash("copy-svg");
    });

  const copyJsx = () =>
    run("copy-jsx", async () => {
      const svg = await fetchSvg();
      await navigator.clipboard.writeText(
        svgToJsx(svg, toComponentName(icon.prefix, icon.name)),
      );
      flash("copy-jsx");
    });

  const copyNIcon = () =>
    run("copy-nicon", async () => {
      const colorProp = color !== "#ffffff" ? ` color="${color}"` : "";
      await navigator.clipboard.writeText(
        `<NIcon name="${icon.prefix}:${icon.name}" size={24}${colorProp} />`,
      );
      flash("copy-nicon");
    });

  const downloadSvg = () =>
    run("dl-svg", async () => {
      const svg = await fetchSvg();
      triggerDownload(new Blob([svg], { type: "image/svg+xml" }), `${icon.name}.svg`);
    });

  const downloadPng = () =>
    run("dl-png", async () => {
      const blob = await svgToPngBlob(await fetchSvg(), 512);
      triggerDownload(blob, `${icon.name}.png`);
    });

  const shareLink = () =>
    run("share", async () => {
      const url = `${window.location.origin}/icon/${icon.prefix}/${icon.name}`;
      if (navigator.share) {
        try {
          await navigator.share({ title: `${icon.name} icon — NIconHub`, url });
          return;
        } catch {
          /* user cancelled or share failed — fall through to copy */
        }
      }
      await navigator.clipboard.writeText(url);
      flash("share");
    });

  const actionBtn =
    "rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-center text-sm sm:px-4 font-semibold text-slate-100 transition hover:border-fuchsia-400/60 hover:bg-white/10 disabled:opacity-50";

  return (
    <div>
      {/* Preview */}
      <div
        className="grid min-h-48 place-items-center overflow-hidden sm:min-h-56 rounded-2xl border border-white/10"
        style={{
          backgroundImage:
            "repeating-conic-gradient(rgba(255,255,255,0.06) 0% 25%, rgba(255,255,255,0.02) 0% 50%)",
          backgroundSize: "24px 24px",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={iconSvgUrl(icon.prefix, icon.name, color)}
          alt={icon.name}
          width={size}
          height={size}
          style={{ width: size, height: size }}
        />
      </div>

      {/* Customize */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Color
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className={`h-9 w-9 rounded-full border transition ${
                  color === c
                    ? "ring-2 ring-fuchsia-400 ring-offset-2 ring-offset-[#0b1120]"
                    : "border-white/20"
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Custom color"
              className="h-9 w-11 cursor-pointer rounded-lg border border-white/20 bg-transparent"
            />
            <span className="font-mono text-xs text-slate-400">{color}</span>
          </div>
        </div>
        <div>
          <label
            htmlFor={`icon-size-${icon.id}`}
            className="text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            Preview size · {size}px
          </label>
          <input
            id={`icon-size-${icon.id}`}
            type="range"
            min={24}
            max={192}
            step={4}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="mt-3 w-full accent-fuchsia-500"
          />
        </div>
      </div>

      {error && <p className="mt-4 text-sm font-medium text-rose-300">{error}</p>}

      {/* Actions */}
      <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
        <button
          type="button"
          aria-pressed={favorite}
          onClick={() => toggle(icon)}
          className={
            favorite
              ? "rounded-xl border border-rose-400/60 bg-rose-500/15 px-4 py-2.5 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25"
              : actionBtn
          }
        >
          {favorite ? "♥ Saved" : "♡ Save to collection"}
        </button>
        <button type="button" className={actionBtn} disabled={busy !== null} onClick={copySvg}>
          {copied === "copy-svg" ? "✓ Copied!" : "Copy SVG"}
        </button>
        <button type="button" className={actionBtn} disabled={busy !== null} onClick={copyJsx}>
          {copied === "copy-jsx" ? "✓ Copied!" : "Copy JSX"}
        </button>
        <button type="button" className={actionBtn} disabled={busy !== null} onClick={downloadSvg}>
          Download SVG
        </button>
        <button type="button" className={actionBtn} disabled={busy !== null} onClick={downloadPng}>
          Download PNG
        </button>
        <button type="button" className={actionBtn} disabled={busy !== null} onClick={shareLink}>
          {copied === "share" ? "✓ Link copied!" : "🔗 Share link"}
        </button>
        {showOpenPage && (
          <Link href={`/icon/${icon.prefix}/${icon.name}`} className={actionBtn}>
            Open page ↗
          </Link>
        )}
        {meta?.author?.url && (
          <a href={meta.author.url} target="_blank" rel="noreferrer" className={actionBtn}>
            Library website ↗
          </a>
        )}
        <button
          type="button"
          className="rounded-xl bg-linear-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-center text-sm font-bold text-white shadow-lg shadow-fuchsia-500/25 transition hover:opacity-90 disabled:opacity-50"
          disabled={busy !== null}
          onClick={copyNIcon}
        >
          {copied === "copy-nicon" ? "✓ Copied!" : "Copy NIcon"}
        </button>
        <a
          href={iconSourceUrl(icon.prefix, icon.name)}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl bg-linear-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90"
        >
          ⓘ Info / Source ↗
        </a>
      </div>
    </div>
  );
}
