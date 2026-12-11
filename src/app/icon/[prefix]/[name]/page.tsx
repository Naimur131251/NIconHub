import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import IconActions from "@/components/IconActions";
import { LicenseBadge } from "@/components/IconDetailModal";
import RelatedIcons from "@/components/RelatedIcons";
import {
  ICONIFY_API,
  iconSourceUrl,
  iconifySvgUrl,
  licenseBadge,
  parseIconId,
  type CollectionMeta,
  type IconResult,
} from "@/lib/iconify";

type Props = { params: Promise<{ prefix: string; name: string }> };

const VALID = /^[a-z0-9-]+$/;

async function loadIcon(prefix: string, name: string): Promise<IconResult | null> {
  if (!VALID.test(prefix) || !VALID.test(name)) return null;
  try {
    const [metaRes, svgRes] = await Promise.all([
      fetch(`${ICONIFY_API}/collections`, { next: { revalidate: 86400 } }),
      fetch(`${ICONIFY_API}/${prefix}/${name}.svg`, {
        next: { revalidate: 86400 },
      }),
    ]);
    if (!svgRes.ok) return null;
    const svg = await svgRes.text();
    if (!svg.includes("<svg")) return null;
    const allMeta: Record<string, CollectionMeta> = metaRes.ok
      ? await metaRes.json()
      : {};
    const collection = allMeta[prefix];
    if (!collection) return null;
    return { id: `${prefix}:${name}`, prefix, name, collection };
  } catch {
    return null;
  }
}

async function loadRelated(icon: IconResult): Promise<IconResult[]> {
  const keyword =
    icon.name
      .replace(/-(outline|filled|fill|solid|bold|duotone|twotone|linear|broken|light|thin|sharp|round|regular)$/, "")
      .split("-")
      .slice(0, 2)
      .join(" ") || icon.name;
  try {
    const url = new URL(`${ICONIFY_API}/search`);
    url.searchParams.set("query", keyword);
    url.searchParams.set("limit", "64");
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const data = await res.json();
    return ((data.icons ?? []) as string[])
      .filter((id) => id !== icon.id)
      .slice(0, 16)
      .map((id) => {
        const { prefix, name } = parseIconId(id);
        return { id, prefix, name, collection: data.collections?.[prefix] };
      });
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { prefix, name } = await params;
  const icon = await loadIcon(prefix, name);
  if (!icon) {
    return {
      title: "Icon not found — NIconHub",
      description: "This icon could not be found on NIconHub.",
    };
  }
  const library = icon.collection?.name ?? prefix;
  const badge = licenseBadge(icon.collection);
  const title = `${name} icon (${library}) — NIconHub`;
  const description = `Download or copy the ${name} icon from ${library}. License: ${badge.label}. Customize color and size, copy SVG/JSX, or open the original source.`;
  const image = iconifySvgUrl(prefix, name, "#d946ef");
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: image, alt: `${name} icon` }],
    },
    twitter: { card: "summary", title, description, images: [image] },
  };
}

export default async function IconPage({ params }: Props) {
  const { prefix, name } = await params;
  const icon = await loadIcon(prefix, name);
  if (!icon) notFound();
  const meta = icon.collection;
  const related = await loadRelated(icon);

  return (
    <section className="mx-auto w-full max-w-5xl px-4 pb-20 pt-10 sm:px-6">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
        <Link href="/" className="transition hover:text-white">
          Search
        </Link>{" "}
        /{" "}
        <Link
          href={`/?prefix=${encodeURIComponent(prefix)}`}
          className="transition hover:text-white"
        >
          {meta?.name ?? prefix}
        </Link>{" "}
        / <span className="text-slate-300">{name}</span>
      </nav>

      <div className="mt-6 rounded-3xl border border-white/10 bg-[#0b1120] p-6 sm:p-8">
        <h1 className="wrap-break-words text-3xl font-extrabold text-white sm:text-4xl">
          {name} <span className="text-slate-500">icon</span>
        </h1>
        <p className="mt-2 text-slate-400">
          {meta?.name ?? prefix}
          {meta?.category ? ` · ${meta.category}` : ""}
          {meta?.author?.name ? ` · by ${meta.author.name}` : ""}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <LicenseBadge icon={icon} />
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
          <a
            href={iconSourceUrl(prefix, name)}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-cyan-300 underline-offset-2 hover:underline"
          >
            Original source ↗
          </a>
        </div>

        <div className="mt-6">
          <IconActions icon={icon} showOpenPage={false} />
        </div>

        <p className="mt-5 text-xs leading-relaxed text-slate-500">
          This icon belongs to {meta?.author?.name ?? "its original author"} (
          {meta?.name ?? prefix}). Use it under the license shown above; the
          info button opens the original source.
        </p>
      </div>

      {related.length > 0 && (
        <div className="mt-14">
          <h2 className="text-2xl font-extrabold text-white">Related icons</h2>
          <p className="mt-1 text-sm text-slate-500">
            More icons like “{name}” from other libraries.
          </p>
          <RelatedIcons icons={related} />
        </div>
      )}
    </section>
  );
}
