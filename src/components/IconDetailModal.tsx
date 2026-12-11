"use client";

import { useCallback, useEffect, useState } from "react";
import {
  iconSourceUrl,
  iconSvgUrl,
  licenseBadge,
  svgToJsx,
  toComponentName,
  type IconResult,
} from "@/lib/iconify";

const PRESET_COLORS = ["#ffffff", "#0f172a", "#e11d48", "#f59e0b", "#22c55e", "#06b6d4", "#8b5cf6", "#ec4899"];

export default function IconDetailModal({
  icon,
  onClose,
}: {
  icon: IconResult;
  onClose: () => void;
}) {
  const [color, setColor] = useState("#ffffff");
  const [size, setSize] = useState(96);
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const meta = icon.collection;
  const badge = licenseBadge(meta);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const fetchSvg = useCallback(async (): Promise<string> => {
    const res = await fetch(
      `/api/svg?icon=${encodeURIComponent(icon.id)}&color=${encodeURIComponent(color)}`,
    );
    if (!res.ok) throw new Error("svg");
    return res.text();
  }, [icon.id, color]);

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

  const downloadSvg = () =>
    run("dl-svg", async () => {
      const svg = await fetchSvg();
      triggerDownload(new Blob([svg], { type: "image/svg+xml" }), `${icon.name}.svg`);
    });

  const downloadPng = () =>
    run("dl-png", async () => {
      const svg = await fetchSvg();
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      try {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("img"));
          img.src = url;
        });
        const px = 512;
        const canvas = document.createElement("canvas");
        canvas.width = px;
        canvas.height = px;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("canvas");
        ctx.drawImage(img, 0, 0, px, px);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/png"),
        );
        if (!blob) throw new Error("png");
        triggerDownload(blob, `${icon.name}.png`);
      } finally {
        URL.revokeObjectURL(url);
      }
    });

  const badgeClass =
    badge.tone === "free"
      ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
      : badge.tone === "attribution"
        ? "bg-amber-500/15 text-amber-300 ring-amber-400/30"
        : "bg-slate-500/15 text-slate-300 ring-slate-400/30";

  const actionBtn =
    "rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-fuchsia-400/60 hover:bg-white/10 disabled:opacity-50";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${icon.name} details`}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0b1120] p-6 shadow-2xl sm:rounded-3xl"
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
            className="rounded-full border border-white/15 px-3 py-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${badgeClass}`}>
            {badge.label}
          </span>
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
          <span className="text-xs text-slate-500">{icon.id}</span>
        </div>

        {/* Preview */}
        <div
          className="mt-5 grid min-h-56 place-items-center rounded-2xl border border-white/10"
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
                  className={`h-8 w-8 rounded-full border transition ${
                    color === c ? "ring-2 ring-fuchsia-400 ring-offset-2 ring-offset-[#0b1120]" : "border-white/20"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                aria-label="Custom color"
                className="h-8 w-10 cursor-pointer rounded-lg border border-white/20 bg-transparent"
              />
              <span className="text-xs font-mono text-slate-400">{color}</span>
            </div>
          </div>
          <div>
            <label
              htmlFor="icon-size"
              className="text-xs font-bold uppercase tracking-wider text-slate-400"
            >
              Preview size · {size}px
            </label>
            <input
              id="icon-size"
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
        <div className="mt-6 flex flex-wrap gap-2.5">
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
          <a
            href={iconSourceUrl(icon.prefix, icon.name)}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90"
          >
            ⓘ Info / Source ↗
          </a>
          {meta?.author?.url && (
            <a
              href={meta.author.url}
              target="_blank"
              rel="noreferrer"
              className={actionBtn}
            >
              Library website ↗
            </a>
          )}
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

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
