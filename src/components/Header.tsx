"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFavorites } from "@/lib/favorites";
import { signOut, useSession } from "@/lib/auth-client";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-linear-to-br from-violet-500 via-fuchsia-500 to-cyan-400 text-lg font-black text-white shadow-lg shadow-fuchsia-500/25">
        N
      </span>
      <span className="text-xl font-extrabold tracking-tight text-white">
        N<span className="text-fuchsia-400">Icon</span>Hub
      </span>
    </span>
  );
}

const NAV = [
  { href: "/", label: "Search" },
  { href: "/collections", label: "Libraries" },
  { href: "/community", label: "🌍 Community" },
  { href: "/collection", label: "♥ Collection" },
  { href: "/create", label: "🎨 Create" },
];

export default function Header() {
  const pathname = usePathname();
  const { count } = useFavorites();
  const { data: session, isPending } = useSession();
  const user = session?.user;
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070b14]/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="NIconHub home">
          <Logo />
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-1 overflow-x-auto whitespace-nowrap text-sm font-medium text-slate-300 scrollbar-none [&::-webkit-scrollbar]:hidden">
          {NAV.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-2 transition hover:bg-white/10 hover:text-white ${
                  active ? "bg-white/10 text-white" : ""
                } ${item.href === "/create" ? "border border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200 hover:bg-fuchsia-500/20" : ""}`}
              >
                {item.label}
                {item.href === "/collection" && count > 0 && (
                  <span
                    aria-label={`${count} saved icons`}
                    className="ml-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white"
                  >
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
          <Link
            href="/about"
            aria-current={pathname === "/about" ? "page" : undefined}
            className={`hidden rounded-lg px-3 py-2 transition hover:bg-white/10 hover:text-white sm:block ${
              pathname === "/about" ? "bg-white/10 text-white" : ""
            }`}
          >
            About
          </Link>
          {!isPending &&
            (user ? (
              <span className="ml-1 flex items-center gap-1">
                <span
                  className="hidden max-w-32 truncate rounded-lg bg-white/10 px-3 py-2 font-semibold text-white md:block"
                  title={user.email}
                >
                  {user.name || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="rounded-lg px-3 py-2 transition hover:bg-white/10 hover:text-white"
                >
                  Logout
                </button>
              </span>
            ) : (
              <span className="ml-1 flex items-center gap-1">
                <Link
                  href="/login"
                  className={`rounded-lg px-3 py-2 transition hover:bg-white/10 hover:text-white ${
                    pathname === "/login" ? "bg-white/10 text-white" : ""
                  }`}
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="hidden rounded-lg bg-linear-to-r from-violet-500 to-fuchsia-500 px-3 py-2 font-semibold text-white transition hover:opacity-90 sm:block"
                >
                  Register
                </Link>
              </span>
            ))}
        </nav>
      </div>
    </header>
  );
}
