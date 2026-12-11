import type { ReactNode } from "react";

/** Shared shell for text pages (About / Licenses / Privacy / Terms). */
export default function StaticPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 pb-20 pt-10 sm:px-6 sm:pb-24 sm:pt-14">
      <h1 className="break-words text-3xl font-black sm:text-4xl tracking-tight text-white">{title}</h1>
      {intro && <p className="mt-4 text-lg leading-relaxed text-slate-300">{intro}</p>}
      <div className="mt-10 space-y-10 text-[15px] leading-relaxed text-slate-400 [&_a]:font-semibold [&_a]:text-fuchsia-300 [&_a:hover]:text-fuchsia-200 [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-slate-200 [&_ul]:space-y-1.5 [&_code]:break-all">
        {children}
      </div>
    </section>
  );
}

export function Section({
  heading,
  children,
}: {
  heading: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h2>{heading}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  );
}
