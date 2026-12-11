import Link from "next/link";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 text-lg font-black text-white shadow-lg shadow-fuchsia-500/25">
        N
      </span>
      <span className="text-xl font-extrabold tracking-tight text-white">
        N<span className="text-fuchsia-400">Icon</span>Hub
      </span>
    </span>
  );
}

export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070b14]/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="NIconHub home">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium text-slate-300">
          <Link href="/" className="rounded-lg px-3 py-2 transition hover:bg-white/10 hover:text-white">
            Search
          </Link>
          <Link
            href="/collections"
            className="rounded-lg px-3 py-2 transition hover:bg-white/10 hover:text-white"
          >
            Libraries
          </Link>
          <a href="#about" className="rounded-lg px-3 py-2 transition hover:bg-white/10 hover:text-white">
            About
          </a>
        </nav>
      </div>
    </header>
  );
}
