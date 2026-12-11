import Link from "next/link";
import { LICENSE_INFO, type PublishedIcon } from "@/lib/community";

export const checkerStyle = {
  backgroundImage:
    "repeating-conic-gradient(rgba(255,255,255,0.06) 0% 25%, rgba(255,255,255,0.02) 0% 50%)",
  backgroundSize: "16px 16px",
} as const;

/** Preview image from the stored, server-generated SVG. */
export function SvgPreview({
  svg,
  title,
  size = 64,
  className = "h-16 w-16",
}: {
  svg: string;
  title: string;
  size?: number;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`}
      alt={title}
      width={size}
      height={size}
      loading="lazy"
      className={className}
    />
  );
}

export default function CommunityCard({ icon }: { icon: PublishedIcon }) {
  const license = LICENSE_INFO[icon.license];
  return (
    <li>
      <Link
        href={`/community/${icon.id}`}
        className="group flex h-full flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-5 text-center transition hover:border-fuchsia-400/50 hover:bg-white/[0.06]"
      >
        <span
          className="grid h-20 w-20 place-items-center rounded-xl border border-white/10"
          style={checkerStyle}
        >
          <SvgPreview svg={icon.svg} title={icon.title} />
        </span>
        <span className="w-full truncate text-sm font-semibold text-slate-100 group-hover:text-white">
          {icon.title}
        </span>
        <span className="w-full truncate text-xs text-slate-500">
          by {icon.authorName} · {icon.category}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            icon.license === "cc0"
              ? "bg-emerald-500/15 text-emerald-300"
              : "bg-amber-500/15 text-amber-300"
          }`}
        >
          {license.badge}
        </span>
        <span className="text-xs text-slate-500">
          ♥ {icon.likes} · ⬇ {icon.downloads}
        </span>
      </Link>
    </li>
  );
}
