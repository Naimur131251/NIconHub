import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import CommunityDetail from "@/components/community/CommunityDetail";
import { LICENSE_INFO, type PublishedIcon } from "@/lib/community";
import { getAuth } from "@/lib/server/auth";
import {
  isAuthConfigured,
  parseObjectId,
  publishedIcons,
  serializeIcon,
  type PublishedDoc,
} from "@/lib/server/community";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function viewerId(): Promise<string | null> {
  const auth = getAuth();
  if (!auth) return null;
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

async function loadIcon(id: string): Promise<PublishedDoc | null> {
  const oid = parseObjectId(id);
  if (!oid || !isAuthConfigured()) return null;
  try {
    return (await publishedIcons().findOne({
      _id: oid,
    })) as unknown as PublishedDoc | null;
  } catch (err) {
    console.error("[community/[id]] load failed:", err);
    return null;
  }
}

export async function generateMetadata({ params }: Ctx): Promise<Metadata> {
  const doc = await loadIcon((await params).id);
  if (!doc || doc.status !== "published") {
    return { title: "Community icon — NIconHub" };
  }
  const title = `${doc.title} icon by ${doc.authorName} — NIconHub Community`;
  const description =
    doc.description ||
    `Download the “${doc.title}” community icon (${LICENSE_INFO[doc.license].label}) created by ${doc.authorName} on NIconHub.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary", title, description },
  };
}

export default async function CommunityIconPage({ params }: Ctx) {
  const { id } = await params;

  if (!isAuthConfigured()) {
    return (
      <section className="mx-auto w-full max-w-3xl px-4 pb-20 pt-16 text-center sm:px-6">
        <p className="text-5xl" aria-hidden>🌍</p>
        <h1 className="mt-4 text-3xl font-black text-white">
          The community gallery is not configured yet
        </h1>
        <p className="mx-auto mt-3 max-w-md text-slate-400">
          Published icons need accounts and a database on this server. Once they
          are set up, community icons will appear here.
        </p>
        <Link
          href="/create"
          className="mt-6 inline-block rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 font-bold text-white transition hover:opacity-90"
        >
          🎨 Create an icon
        </Link>
      </section>
    );
  }

  const doc = await loadIcon(id);
  const viewer = await viewerId();
  if (!doc || (doc.status !== "published" && doc.userId !== viewer)) {
    notFound();
  }

  let related: PublishedIcon[] = [];
  try {
    const docs = (await publishedIcons()
      .find({
        status: "published",
        category: doc.category,
        _id: { $ne: doc._id },
      })
      .sort({ createdAt: -1 })
      .limit(12)
      .toArray()) as unknown as PublishedDoc[];
    related = docs.map((d) => serializeIcon(d, viewer));
  } catch (err) {
    console.error("[community/[id]] related failed:", err);
  }

  return (
    <CommunityDetail
      icon={serializeIcon(doc, viewer, { includeDesign: true })}
      related={related}
    />
  );
}
