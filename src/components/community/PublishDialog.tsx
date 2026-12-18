"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { designToSvg, type Design } from "@/components/creator/model";
import {
  COMMUNITY_CATEGORIES,
  LICENSE_INFO,
  notifyPublishedChanged,
  type CommunityLicense,
  type PublishedIcon,
} from "@/lib/community";
import { useSession } from "@/lib/auth-client";
import { SvgPreview, checkerStyle } from "./CommunityCard";

/**
 * Publish one of your created designs to the community gallery.
 * Guests are sent to login first; without a configured database the API's
 * clear 503 message is shown instead of crashing.
 */
export default function PublishDialog({
  design,
  defaultTitle,
  returnTo,
  onClose,
}: {
  design: Design;
  defaultTitle: string;
  /** Where to come back to after login, e.g. "/collection" or "/create". */
  returnTo: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [title, setTitle] = useState(defaultTitle);
  const [category, setCategory] = useState<string>("UI");
  const [tags, setTags] = useState("");
  const [license, setLicense] = useState<CommunityLicense>("cc0");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<PublishedIcon | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async () => {
    if (busy) return;
    if (!session?.user) {
      router.push(`/login?next=${encodeURIComponent(returnTo)}`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category, tags, license, description, design }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        icon?: PublishedIcon;
        error?: string;
        code?: string;
      };
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(returnTo)}`);
        return;
      }
      if (!res.ok || !data.icon) {
        setError(
          data.code === "AUTH_NOT_CONFIGURED"
            ? "Publishing is not available yet — accounts/database are not configured on this server."
            : (data.error ?? "Publishing failed. Please try again."),
        );
        return;
      }
      setPublished(data.icon);
      notifyPublishedChanged();
    } catch {
      setError("Publishing failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  /** AI name/tags from the design's elements; local fallback if AI is off. */
  const aiSuggest = async () => {
    if (aiBusy) return;
    const elements = design.elements
      .filter((e) => !e.hidden && e.type !== "image" && e.type !== "path")
      .map((e) => ({
        type: e.type,
        name: e.name,
        x: e.x,
        y: e.y,
        w: e.w,
        h: e.h,
        rotation: e.rotation,
        fill: e.fill,
        stroke: e.stroke,
        ...(e.type === "text" ? { text: e.text } : {}),
      }));
    const localFallback = () => {
      const shapes = [...new Set(elements.map((e) => e.type))].filter(
        (t) => !["circle", "rect", "roundedRect"].includes(t),
      );
      const main = shapes[0] ?? elements[0]?.type ?? "icon";
      const pretty = main.charAt(0).toUpperCase() + main.slice(1);
      setTitle(`${pretty} Icon`);
      setTags([...shapes, "icon", "minimal"].join(", "));
      setAiNote("AI is not configured — suggested locally from your shapes.");
    };
    if (!elements.length) {
      setAiNote("Draw something first, then ask AI for a name.");
      return;
    }
    setAiBusy(true);
    setAiNote("");
    try {
      const res = await fetch("/api/ai/icon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "meta", elements }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        title?: string;
        tags?: string[];
        category?: string;
        code?: string;
      };
      if (!res.ok || !data.title) {
        localFallback();
        return;
      }
      setTitle(data.title);
      if (data.tags?.length) setTags(data.tags.join(", "));
      if (
        data.category &&
        (COMMUNITY_CATEGORIES as readonly string[]).includes(data.category)
      ) {
        setCategory(data.category);
      }
      setAiNote("✨ Suggested by AI — edit anything before publishing.");
    } catch {
      localFallback();
    } finally {
      setAiBusy(false);
    }
  };

  const input =
    "mt-1 w-full rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-fuchsia-400/70 focus:outline-none";
  const label = "block text-xs font-semibold uppercase tracking-wide text-slate-400";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/70 p-0 sm:items-center sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Publish icon to the community"
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0b1120] p-4 sm:rounded-3xl sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-xl font-extrabold text-white">🌍 Publish to Community</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg px-2 py-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        {published ? (
          <div className="py-6 text-center">
            <p className="text-4xl" aria-hidden>🎉</p>
            <p className="mt-3 text-lg font-bold text-white">Your icon is live!</p>
            <p className="mt-1 text-sm text-slate-400">
              “{published.title}” is now in the community gallery under{" "}
              {LICENSE_INFO[published.license].label}.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Link
                href={`/community/${published.id}`}
                className="rounded-xl bg-linear-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 font-bold text-white transition hover:opacity-90"
              >
                View icon
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 font-semibold text-slate-100 transition hover:bg-white/10"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-col gap-4 min-[420px]:flex-row min-[420px]:items-center">
              <span
                className="grid h-20 w-20 shrink-0 place-items-center rounded-xl border border-white/10"
                style={checkerStyle}
              >
                <SvgPreview svg={designToSvg(design, 128)} title={title || "Your icon"} />
              </span>
              <p className="text-sm text-slate-400">
                Everyone will be able to find, like and download this icon from the{" "}
                <Link href="/community" className="font-semibold text-fuchsia-300 hover:text-fuchsia-200">
                  Community gallery
                </Link>
                , under the license you choose.
              </p>
            </div>

            {!isPending && !session?.user && (
              <p className="mt-4 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                You need an account to publish. Clicking Publish will take you to login
                first — your design stays saved in this browser.
              </p>
            )}

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={aiSuggest}
                  disabled={aiBusy}
                  className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/10 px-3 py-1.5 text-xs font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/20 disabled:opacity-50"
                >
                  {aiBusy ? "Thinking…" : "✨ AI suggest name & tags"}
                </button>
                {aiNote && (
                  <p className="text-right text-[11px] leading-snug text-slate-400">
                    {aiNote}
                  </p>
                )}
              </div>
              <label className={label}>
                Title *
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Rocket badge"
                  className={input}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={label}>
                  Category *
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`${input} bg-[#0b1120]`}
                  >
                    {COMMUNITY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={label}>
                  Tags (comma separated)
                  <input
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="rocket, space, launch"
                    className={input}
                  />
                </label>
              </div>
              <fieldset>
                <legend className={label}>License *</legend>
                <div className="mt-2 space-y-2">
                  {(Object.keys(LICENSE_INFO) as CommunityLicense[]).map((key) => (
                    <label
                      key={key}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition ${
                        license === key
                          ? "border-fuchsia-400/60 bg-fuchsia-500/10"
                          : "border-white/10 bg-white/3 hover:bg-white/6"
                      }`}
                    >
                      <input
                        type="radio"
                        name="license"
                        value={key}
                        checked={license === key}
                        onChange={() => setLicense(key)}
                        className="mt-1 accent-fuchsia-500"
                      />
                      <span>
                        <span className="block text-sm font-bold text-white">
                          {LICENSE_INFO[key].label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">
                          {LICENSE_INFO[key].meaning}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className={label}>
                Description (optional)
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="What is this icon for?"
                  className={input}
                />
              </label>
            </div>

            {error && (
              <p className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {error}
              </p>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 font-semibold text-slate-100 transition hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={busy || title.trim().length < 2}
                className="rounded-xl bg-linear-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 font-bold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Publishing…" : session?.user ? "🌍 Publish icon" : "Login to publish"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
