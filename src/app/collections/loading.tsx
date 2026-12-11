export default function Loading() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading"
      className="mx-auto w-full max-w-6xl px-4 pb-24 pt-16 sm:px-6"
    >
      <div className="mx-auto h-10 w-72 max-w-full animate-pulse rounded-2xl bg-white/5" />
      <div className="mx-auto mt-4 h-5 w-96 max-w-full animate-pulse rounded-xl bg-white/5" />
      <div className="mt-12 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {Array.from({ length: 24 }).map((_, i) => (
          <div
            key={i}
            className="aspect-square animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]"
          />
        ))}
      </div>
    </section>
  );
}
