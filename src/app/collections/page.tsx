import CollectionsExplorer, {
  type CollectionEntry,
} from "@/components/CollectionsExplorer";
import { ICONIFY_API, type CollectionMeta } from "@/lib/iconify";

export const metadata = {
  title: "Icon Libraries — NIconHub",
  description:
    "Browse every icon library on NIconHub with author, category, icon count and license.",
};

async function getCollections(): Promise<CollectionEntry[]> {
  const res = await fetch(`${ICONIFY_API}/collections`, {
    next: { revalidate: 86400 },
  });
  if (!res.ok) throw new Error("collections");
  const data: Record<string, CollectionMeta> = await res.json();
  return Object.entries(data)
    .map(([prefix, meta]) => ({ prefix, ...meta }))
    .sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
}

export default async function CollectionsPage() {
  let collections: CollectionEntry[] = [];
  let failed = false;
  try {
    collections = await getCollections();
  } catch {
    failed = true;
  }
  const totalIcons = collections.reduce((sum, c) => sum + (c.total ?? 0), 0);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6">
      <h1 className="text-4xl font-black tracking-tight text-white">
        Icon libraries
      </h1>
      <p className="mt-3 max-w-2xl text-slate-400">
        {failed
          ? "We could not load the library list right now. Please refresh in a moment."
          : `${collections.length.toLocaleString()} libraries · ${totalIcons.toLocaleString()} icons. Pick a library to browse it, and check its license before using its icons.`}
      </p>
      <div className="mt-8">
        {failed ? (
          <div className="rounded-3xl border border-rose-400/30 bg-rose-500/10 px-6 py-14 text-center">
            <p className="text-4xl" aria-hidden>⚠️</p>
            <p className="mt-3 font-semibold text-rose-200">
              Could not reach the icon service.
            </p>
          </div>
        ) : (
          <CollectionsExplorer collections={collections} />
        )}
      </div>
    </section>
  );
}
