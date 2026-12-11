import Link from "next/link";
import { Logo } from "./Header";

export default function Footer() {
  return (
    <footer id="about" className="border-t border-white/10 bg-[#05080f]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:gap-10 sm:py-14 sm:px-6 md:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Every icon. One hub. NIconHub searches across the world&apos;s open
            icon libraries in one place, so you can find, preview, customize
            and copy the icon you need in seconds.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-white">
            Licenses &amp; sources
          </h3>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Icons belong to their original authors and libraries. Each icon
            shows its license condition — free, attribution required, or the
            library&apos;s own terms — and the info button takes you to the
            original source. Community icons are published by their creators
            under CC0 or CC BY 4.0. Always follow the license shown before
            using an icon in your project.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-white">
            Coming next
          </h3>
          <ul className="mt-4 space-y-2 text-sm text-slate-400">
            <li>🎨 <Link href="/create" className="text-fuchsia-300 hover:text-fuchsia-200">Create &amp; customize your own unique icons</Link> — live now</li>
            <li>🌍 <Link href="/community" className="text-fuchsia-300 hover:text-fuchsia-200">Community gallery — publish &amp; download user icons</Link> — live now</li>
            <li>♥ <Link href="/collection" className="text-fuchsia-300 hover:text-fuchsia-200">My Collection — favorites &amp; exports</Link> — live now</li>
            <li>🗂️ Accounts to sync collections across devices — live now</li>
            <li>💎 Premium icon previews with source links</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-sm text-slate-500">
        <nav
          aria-label="Footer"
          className="mb-3 flex flex-wrap justify-center gap-x-5 gap-y-2"
        >
          <Link href="/about" className="py-1 hover:text-slate-300">About</Link>
          <Link href="/licenses" className="py-1 hover:text-slate-300">Licenses</Link>
          <Link href="/privacy" className="py-1 hover:text-slate-300">Privacy</Link>
          <Link href="/terms" className="py-1 hover:text-slate-300">Terms</Link>
          <Link href="/community" className="py-1 hover:text-slate-300">Community</Link>
          <Link href="/create" className="py-1 hover:text-slate-300">Create</Link>
        </nav>
        NIconHub — built by <span className="font-semibold text-slate-300">MD Naimur Rahman</span>
      </div>
    </footer>
  );
}
