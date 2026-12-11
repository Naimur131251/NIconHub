"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useFavorites } from "@/lib/favorites";
import { signOut, useSession } from "@/lib/auth-client";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={36} height={36} className="h-9 w-9" />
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
  { href: "/about", label: "About" },
];

export default function Header() {
  const pathname = usePathname();
  const { count } = useFavorites();
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the mobile dropdown whenever the page changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const badge = (href: string) =>
    href === "/collection" && count > 0 ? (
      <span
        aria-label={`${count} saved icons`}
        className="ml-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white"
      >
        {count}
      </span>
    ) : null;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070b14]/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="NIconHub home" className="shrink-0">
          <Logo />
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 whitespace-nowrap text-sm font-medium text-slate-300 md:flex"
        >
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`rounded-lg px-3 py-2.5 transition hover:bg-white/10 hover:text-white ${
                isActive(item.href) ? "bg-white/10 text-white" : ""
              } ${item.href === "/create" ? "border border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200 hover:bg-fuchsia-500/20" : ""}`}
            >
              {item.label}
              {badge(item.href)}
            </Link>
          ))}
          {!isPending &&
            (user ? (
              <span className="ml-1 flex items-center gap-1">
                <span
                  className="hidden max-w-32 truncate rounded-lg bg-white/10 px-3 py-2 font-semibold text-white lg:block"
                  title={user.email}
                >
                  {user.name || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="rounded-lg px-3 py-2.5 transition hover:bg-white/10 hover:text-white"
                >
                  Logout
                </button>
              </span>
            ) : (
              <span className="ml-1 flex items-center gap-1">
                <Link
                  href="/login"
                  className={`rounded-lg px-3 py-2.5 transition hover:bg-white/10 hover:text-white ${
                    pathname === "/login" ? "bg-white/10 text-white" : ""
                  }`}
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg bg-linear-to-r from-violet-500 to-fuchsia-500 px-3 py-2 font-semibold text-white transition hover:opacity-90"
                >
                  Register
                </Link>
              </span>
            ))}
        </nav>

        {/* Hamburger button (mobile / tablet) */}
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white md:hidden"
        >
          <span className="flex flex-col items-center gap-1.25" aria-hidden>
            <span
              className={`block h-0.5 w-6 rounded bg-current transition-transform duration-200 ${
                menuOpen ? "translate-y-1.75 rotate-45" : ""
              }`}
            />
            <span
              className={`block h-0.5 w-6 rounded bg-current transition-opacity duration-200 ${
                menuOpen ? "opacity-0" : ""
              }`}
            />
            <span
              className={`block h-0.5 w-6 rounded bg-current transition-transform duration-200 ${
                menuOpen ? "-translate-y-1.75 -rotate-45" : ""
              }`}
            />
          </span>
        </button>
      </div>

      {/* Mobile dropdown menu */}
      {menuOpen && (
        <nav
          id="mobile-menu"
          aria-label="Mobile navigation"
          className="border-t border-white/10 bg-[#070b14]/70 px-4 py-3 backdrop-blur-xl md:hidden"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1 text-[15px] font-medium text-slate-200">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`flex items-center rounded-lg px-3 py-3 transition hover:bg-white/10 hover:text-white ${
                  isActive(item.href) ? "bg-white/10 text-white" : ""
                } ${item.href === "/create" ? "border border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200" : ""}`}
              >
                {item.label}
                {badge(item.href)}
              </Link>
            ))}
            {!isPending &&
              (user ? (
                <>
                  <span
                    className="truncate rounded-lg bg-white/10 px-3 py-3 font-semibold text-white"
                    title={user.email}
                  >
                    {user.name || user.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOut();
                    }}
                    className="rounded-lg px-3 py-3 text-left transition hover:bg-white/10 hover:text-white"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className={`rounded-lg px-3 py-3 transition hover:bg-white/10 hover:text-white ${
                      pathname === "/login" ? "bg-white/10 text-white" : ""
                    }`}
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-lg bg-linear-to-r from-violet-500 to-fuchsia-500 px-3 py-3 text-center font-semibold text-white transition hover:opacity-90"
                  >
                    Register
                  </Link>
                </>
              ))}
          </div>
        </nav>
      )}
    </header>
  );
}
