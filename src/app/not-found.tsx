import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto w-full max-w-2xl px-4 pb-24 pt-20 text-center sm:px-6">
      <p className="text-6xl" aria-hidden>
        🕳️
      </p>
      <h1 className="mt-4 text-3xl font-extrabold text-white">Not found</h1>
      <p className="mx-auto mt-2 max-w-md text-slate-400">
        This icon or page does not exist (or the library/name in the link is
        wrong). Try searching for the icon instead.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <Link
          href="/"
          className="rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 font-bold text-white transition hover:opacity-90"
        >
          Search icons
        </Link>
        <Link
          href="/collections"
          className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 font-semibold text-slate-100 transition hover:bg-white/10"
        >
          Browse libraries
        </Link>
      </div>
    </section>
  );
}
