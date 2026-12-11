import { Suspense } from "react";
import type { Metadata } from "next";
import CommunityGallery from "@/components/community/CommunityGallery";
import {
  COMMUNITY_CATEGORIES,
  type CommunitySort,
} from "@/lib/community";

export const metadata: Metadata = {
  title: "Community Icons — NIconHub",
  description:
    "Unique icons created and published by NIconHub users. Download free CC0 icons or CC BY icons with author credit — or publish your own.",
};

async function GalleryFromSearchParams({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; sort?: string }>;
}) {
  const { q = "", category = "all", sort = "newest" } = await searchParams;
  return (
    <CommunityGallery
      key={`${q}:${category}:${sort}`}
      initialQuery={q}
      initialCategory={
        (COMMUNITY_CATEGORIES as readonly string[]).includes(category)
          ? category
          : "all"
      }
      initialSort={
        sort === "likes" || sort === "downloads" ? (sort as CommunitySort) : "newest"
      }
    />
  );
}

export default function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; sort?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-12 sm:px-6">
          <div className="h-10 w-72 animate-pulse rounded-xl bg-white/5" />
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-white/5" />
            ))}
          </div>
        </div>
      }
    >
      <GalleryFromSearchParams searchParams={searchParams} />
    </Suspense>
  );
}
