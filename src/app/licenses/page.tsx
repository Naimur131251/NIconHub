import type { Metadata } from "next";
import Link from "next/link";
import StaticPage, { Section } from "@/components/StaticPage";

export const metadata: Metadata = {
  title: "Licenses",
  description:
    "What the Free, Attribution required, CC0 and CC BY badges on NIconHub mean, our premium/source-link policy, and how to report an icon.",
  alternates: { canonical: "/licenses" },
};

export default function LicensesPage() {
  return (
    <StaticPage
      title="Licenses"
      intro="Every icon on NIconHub shows its license condition. This page explains the badges in plain language — but the license text at the original source is always the one that counts."
    >
      <Section heading="The badges">
        <ul>
          <li>
            <strong>Free · MIT / Apache 2.0 / ISC / CC0</strong> — open-source
            licenses. You can use, copy, modify and ship the icon in personal
            and commercial projects. MIT/Apache/ISC ask you to keep the
            copyright/license notice in your project; CC0 needs no credit at
            all.
          </li>
          <li>
            <strong>Attribution required · CC BY 4.0</strong> — free to use,
            including commercially, as long as you credit the author. Each
            community icon page gives you a ready-to-copy credit line.
          </li>
          <li>
            <strong>Other license titles</strong> — some libraries use their
            own terms (for example CC BY-SA or CC BY-NC). Click the license
            link or the Info / Source button on the icon and follow those
            terms; NC means non-commercial use only.
          </li>
        </ul>
      </Section>

      <Section heading="Community icons">
        <p>
          Icons in the <Link href="/community">Community gallery</Link> are
          published by their creators under <strong>CC0</strong> (public
          domain dedication — no credit needed) or{" "}
          <strong>CC BY 4.0</strong> (credit the author). The license shown on
          the icon page is the one the publisher chose.
        </p>
      </Section>

      <Section heading="Paid and premium icons">
        <p>
          NIconHub only offers direct copy/download for icons whose licenses
          allow it. Paid or conditional icons from commercial libraries are
          never redistributed here: if such an icon is ever shown, it will be
          as a preview with metadata only, and the Info button will link to
          the original website where you can license it under that
          site&apos;s terms. An info/source link does not by itself grant any
          right to use a paid icon.
        </p>
      </Section>

      <Section heading="Reporting an icon / takedown">
        <p>
          If you believe an icon infringes your rights — for example a
          community icon copied from your work — use the{" "}
          <strong>Report</strong> button on its page. Icons that receive
          multiple reports are hidden automatically pending review. For
          urgent or legal takedown requests, contact the site owner,{" "}
          <strong>MD Naimur Rahman</strong>, through the contact channel
          listed on the site (placeholder: add a contact email here before
          public launch) with the icon link and proof of ownership, and it
          will be reviewed and removed if the claim is valid.
        </p>
      </Section>

      <Section heading="Disclaimer">
        <p>
          License information is shown in good faith from each library&apos;s
          published metadata, but NIconHub cannot guarantee it is complete or
          error-free. Always check the license at the original source before
          using an icon in a commercial product.
        </p>
      </Section>
    </StaticPage>
  );
}
