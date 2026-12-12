"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  designToJsx,
  toComponentName,
  toFileName,
} from "@/components/creator/model";
import { LICENSE_INFO, notifyPublishedChanged, type PublishedIcon } from "@/lib/community";
import { svgToPngBlob, triggerDownload } from "@/lib/download";
import { useSession } from "@/lib/auth-client";
import CommunityCard, { SvgPreview, checkerStyle } from "./CommunityCard";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function CommunityDetail({
  icon,
  related,
}: {
  icon: PublishedIcon;
  related: PublishedIcon[];
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const [likes, setLikes] = useState(icon.likes);
  const [liked, setLiked] = useState(icon.likedByMe);
  const [downloads, setDownloads] = useState(icon.downloads);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const license = LICENSE_INFO[icon.license];
  const attribution = `“${icon.title}” icon by ${icon.authorName} via NIconHub — ${license.label} (${license.url})`;

  const flash = (msg: string) => {
    setNotice(msg);
    setError(null);
  };

  const countDownload = () => {
    setDownloads((d) => d + 1);
    void fetch(`/api/community/${icon.id}/download`, { method: "POST" }).catch(() => {});
  };

  const requireLogin = () =>
    router.push(`/login?next=${encodeURIComponent(`/community/${icon.id}`)}`);

  const toggleLike = async () => {
    if (busy) return;
    if (!session?.user) return requireLogin();
    setBusy(true);
    try {
      const res = await fetch(`/api/community/${icon.id}/like`, { method: "POST" });
      if (res.status === 401) return requireLogin();
      const data = (await res.json().catch(() => ({}))) as {
        liked?: boolean;
        likes?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Like failed");
      setLiked(Boolean(data.liked));
      if (typeof data.likes === "number") setLikes(data.likes);
    } catch {
      setError("Could not update your like. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const report = async () => {
    if (busy) return;
    if (!session?.user) return requireLogin();
    if (!window.confirm("Report this icon? Icons with several reports are hidden pending review.")) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/community/${icon.id}/report`, { method: "POST" });
      if (res.status === 401) return requireLogin();
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        alreadyReported?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Report failed");
      flash(
        data.alreadyReported
          ? "You already reported this icon. Thank you."
          : "Report sent. Thank you for keeping the gallery safe.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Report failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const unpublish = async () => {
    if (busy) return;
    if (!window.confirm(`Unpublish and delete “${icon.title}” from the community?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/community/${icon.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("delete failed");
      notifyPublishedChanged();
      router.push("/collection");
    } catch {
      setError("Could not unpublish this icon. Try again.");
      setBusy(false);
    }
  };

  const btn =
    "rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-fuchsia-400/60 hover:bg-white/10 disabled:opacity-50";

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6">
      <Link href="/community" className="text-sm font-semibold text-fuchsia-300 hover:text-fuchsia-200">
        ← Community gallery
      </Link>

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,420px)_1fr]">
        <div
          className="grid aspect-square place-items-center rounded-3xl border border-white/10"
          style={checkerStyle}
        >
          <SvgPreview
            svg={icon.svg}
            title={icon.title}
            size={256}
            className="h-48 w-48 max-w-full sm:h-64 sm:w-64"
          />
        </div>

        <div>
          <h1 className="wrap-break-words text-3xl font-black tracking-tight text-white sm:text-4xl">{icon.title}</h1>
          <p className="mt-2 text-slate-400">
            by <span className="font-semibold text-slate-200">{icon.authorName}</span>
            {" · "}
            {icon.category}
            {" · "}
            {new Date(icon.createdAt).toLocaleDateString()}
          </p>
          {icon.status === "hidden" && (
            <p className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              This icon is hidden from the gallery pending review
              {typeof icon.reports === "number" ? ` (${icon.reports} reports)` : ""}. Only
              you can see it.
            </p>
          )}
          {icon.description && (
            <p className="mt-4 wrap-break-words leading-relaxed text-slate-300">{icon.description}</p>
          )}
          {icon.tags.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Tags">
              {icon.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    href={`/community?q=${encodeURIComponent(tag)}`}
                    className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-fuchsia-400/50 hover:text-white"
                  >
                    #{tag}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 rounded-2xl border border-white/10 bg-white/3 p-4">
            <p className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  icon.license === "cc0"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/15 text-amber-300"
                }`}
              >
                {license.label}
              </span>
              <a
                href={license.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-fuchsia-300 hover:text-fuchsia-200"
              >
                License details ↗
              </a>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{license.meaning}</p>
            {icon.license === "cc-by" && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-lg bg-black/40 px-3 py-2 text-xs text-slate-300">
                  {attribution}
                </code>
                <button
                  type="button"
                  className={btn}
                  onClick={async () =>
                    flash((await copyText(attribution)) ? "Attribution copied ✓" : "Copy failed")
                  }
                >
                  Copy credit
                </button>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-xl bg-linear-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-sm font-bold text-white transition hover:opacity-90"
              onClick={() => {
                triggerDownload(
                  new Blob([icon.svg], { type: "image/svg+xml" }),
                  `${toFileName(icon.title)}.svg`,
                );
                countDownload();
              }}
            >
              ⬇ Download SVG
            </button>
            <button
              type="button"
              className={btn}
              onClick={async () => {
                try {
                  const blob = await svgToPngBlob(icon.svg, 512);
                  triggerDownload(blob, `${toFileName(icon.title)}.png`);
                  countDownload();
                } catch {
                  setError("PNG export failed. Please try again.");
                }
              }}
            >
              ⬇ PNG 512
            </button>
            <button
              type="button"
              className={btn}
              onClick={async () =>
                flash((await copyText(icon.svg)) ? "SVG code copied ✓" : "Copy failed")
              }
            >
              Copy SVG
            </button>
            {icon.design && (
              <button
                type="button"
                className={btn}
                onClick={async () =>
                  flash(
                    (await copyText(designToJsx(icon.design!, toComponentName(icon.title))))
                      ? "React component copied ✓"
                      : "Copy failed",
                  )
                }
              >
                Copy JSX
              </button>
            )}
            <button
              type="button"
              className="rounded-xl bg-linear-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-fuchsia-500/25 transition hover:opacity-90 disabled:opacity-50"
              onClick={async () =>
                flash(
                  (await copyText(`<NIcon name="community:${icon.id}" size={24} />`))
                    ? "NIcon code copied ✓"
                    : "Copy failed",
                )
              }
            >
              Copy NIcon
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleLike}
              disabled={busy}
              aria-pressed={liked}
              className={`rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:opacity-50 ${
                liked
                  ? "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/60"
                  : "border border-white/15 bg-white/5 text-slate-100 hover:border-rose-400/50"
              }`}
            >
              {liked ? "♥ Liked" : "♡ Like"} · {likes}
            </button>
            <span className="px-1 text-sm text-slate-500">⬇ {downloads} downloads</span>
            {!icon.isOwner && (
              <button
                type="button"
                onClick={report}
                disabled={busy}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-white/5 hover:text-rose-300 disabled:opacity-50"
              >
                ⚑ Report
              </button>
            )}
            {icon.isOwner && (
              <button
                type="button"
                onClick={unpublish}
                disabled={busy}
                className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                Unpublish / delete
              </button>
            )}
          </div>

          {notice && <p className="mt-4 text-sm font-medium text-emerald-300">{notice}</p>}
          {error && <p className="mt-4 text-sm font-medium text-rose-300">{error}</p>}
        </div>
      </div>

      {related.length > 0 && (
        <>
          <h2 className="mt-16 text-2xl font-extrabold text-white">
            More {icon.category} icons
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {related.map((rel) => (
              <CommunityCard key={rel.id} icon={rel} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
