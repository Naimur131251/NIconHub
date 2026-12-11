import { Suspense } from "react";
import Link from "next/link";
import SearchExplorer from "@/components/SearchExplorer";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site";

async function ExplorerFromSearchParams({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; prefix?: string }>;
}) {
  const { q = "", prefix = "" } = await searchParams;

  return (
    <SearchExplorer
      key={`${prefix}:${q}`}
      initialQuery={q}
      initialPrefix={prefix}
    />
  );
}

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; prefix?: string }>;
}) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: siteUrl(),
    description: SITE_DESCRIPTION,
    author: { "@type": "Person", name: "MD Naimur Rahman" },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl()}/?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section className="relative overflow-hidden px-4 pb-12 pt-10 text-center sm:px-6 sm:pb-14 sm:pt-20">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(168,85,247,0.25),transparent),radial-gradient(ellipse_40%_40%_at_80%_20%,rgba(34,211,238,0.15),transparent)]"
        />
        <div className="relative mx-auto max-w-3xl">
          <p className="inline-block rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-fuchsia-300">
            All icon libraries · One search
          </p>
          <h1 className="mt-6 text-4xl font-black min-[420px]:text-5xl tracking-tight text-white sm:text-6xl">
            Every icon.
            <span className="bg-linear-to-r from-violet-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
              {" "}
              One hub.
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Search matching and related icons from every major library, check
            the license, customize, and copy or download — or jump to the
            original source with the info button.
          </p>
          <div className="mt-7 flex flex-col items-stretch justify-center gap-2 min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:items-center">
            <Link
              href="/create"
              className="inline-block rounded-xl border border-fuchsia-400/50 bg-fuchsia-500/15 px-5 py-2.5 text-sm font-bold text-fuchsia-100 transition hover:bg-fuchsia-500/25"
            >
              🎨 Or create your own icon →
            </Link>
            <Link
              href="/community"
              className="inline-block rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-5 py-2.5 text-sm font-bold text-cyan-100 transition hover:bg-cyan-500/20"
            >
              🌍 Browse community icons
            </Link>
          </div>
        </div>
      </section>

      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
            <div className="h-14 animate-pulse rounded-2xl bg-white/5" />
            <div className="mt-10 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
              {Array.from({ length: 24 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-square animate-pulse rounded-2xl bg-white/5"
                />
              ))}
            </div>
          </div>
        }
      >
        <ExplorerFromSearchParams searchParams={searchParams} />
      </Suspense>
    </>
  );
}
