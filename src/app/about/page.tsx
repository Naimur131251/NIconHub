import type { Metadata } from "next";
import Link from "next/link";
import StaticPage, { Section } from "@/components/StaticPage";

export const metadata: Metadata = {
  title: "About",
  description:
    "What NIconHub is: one search across all major open icon libraries, with category, license and source for every icon — plus a creator and community gallery.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <StaticPage
      title="About NIconHub"
      intro="Every icon. One hub. NIconHub is an icon search engine: type an icon name once and see matching and related icons from all major open icon libraries in one place."
    >
      <Section heading="How it works">
        <ul>
          <li>
            <strong>Search</strong> — results come from hundreds of open icon
            libraries (via the public Iconify API), each shown with its name,
            library, category and license condition.
          </li>
          <li>
            <strong>License badge</strong> — every icon is labelled{" "}
            <strong>Free</strong>, <strong>Attribution required</strong>, or
            with its library&apos;s own license title, so you know the
            condition before you use it. See the{" "}
            <Link href="/licenses">Licenses page</Link> for what each badge
            means.
          </li>
          <li>
            <strong>Info / Source button</strong> — opens the icon&apos;s
            original source page, where you can read the full license and use
            the icon under that site&apos;s terms.
          </li>
          <li>
            <strong>Customize &amp; export</strong> — change color and size,
            then copy SVG or React/JSX code, or download SVG/PNG. Save icons
            to <Link href="/collection">My Collection</Link> and export the
            whole set as a ZIP, SVG sprite or JSON manifest.
          </li>
        </ul>
      </Section>

      <Section heading="Create and publish your own">
        <p>
          The <Link href="/create">Icon Creator</Link> lets anyone draw and
          customize a unique icon from shapes, text and a freehand pen — no
          design software needed. With a free account you can publish your
          icons to the <Link href="/community">Community gallery</Link> under
          CC0 or CC BY 4.0, and download icons other people have published.
        </p>
      </Section>

      <Section heading="Community rules (summary)">
        <ul>
          <li>Only publish icons you created yourself, or that you have the right to share under the license you choose.</li>
          <li>Do not trace, copy or re-upload other people&apos;s icons as your own.</li>
          <li>No offensive, misleading or illegal content.</li>
          <li>
            Anyone can report an icon; icons with multiple reports are hidden
            automatically pending review. See the{" "}
            <Link href="/terms">Terms</Link> for details.
          </li>
        </ul>
      </Section>

      <Section heading="Who built it">
        <p>
          NIconHub is built by <strong>MD Naimur Rahman</strong> — the N is
          for Naimur, plus Icon, plus Hub: all icons, in one hub. Icons
          themselves belong to their original authors and libraries; NIconHub
          helps you find them and understand their licenses.
        </p>
      </Section>
    </StaticPage>
  );
}
