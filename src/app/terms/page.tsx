import type { Metadata } from "next";
import Link from "next/link";
import StaticPage, { Section } from "@/components/StaticPage";

export const metadata: Metadata = {
  title: "Terms of Use",
  description:
    "NIconHub terms: icon licenses belong to their authors, community publishing rules, report/takedown process.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <StaticPage
      title="Terms of Use"
      intro="By using NIconHub you agree to these terms. They are written to be short and readable."
    >
      <Section heading="Icons and licenses">
        <ul>
          <li>
            Icons found through search belong to their original authors and
            libraries. Your right to use an icon comes from{" "}
            <strong>its license</strong> (shown on every icon, explained on
            the <Link href="/licenses">Licenses page</Link>), not from
            NIconHub.
          </li>
          <li>
            Community icons are licensed by their publishers under CC0 or
            CC BY 4.0 as shown on each icon page.
          </li>
          <li>
            Do not use NIconHub to bypass paywalls, remove watermarks, or
            redistribute paid icons.
          </li>
        </ul>
      </Section>

      <Section heading="Publishing to the Community">
        <ul>
          <li>You keep ownership of icons you create and publish.</li>
          <li>
            By publishing, you grant everyone a license to use that icon
            under the license you selected (CC0 or CC BY 4.0), and you grant
            NIconHub the right to host, display and distribute it as part of
            the gallery. This grant for already-downloaded copies cannot be
            revoked, as the CC licenses provide.
          </li>
          <li>
            You promise the icon is your own work (or you have the right to
            share it), and that it is not offensive, misleading or illegal.
          </li>
          <li>You can unpublish your icons at any time from My Collection.</li>
        </ul>
      </Section>

      <Section heading="Reports and takedown">
        <p>
          Anyone with an account can report a community icon. Icons receiving
          multiple reports are hidden automatically pending review, and
          NIconHub may remove content or suspend accounts that break these
          rules. Rights holders can also request takedown as described on
          the <Link href="/licenses">Licenses page</Link>.
        </p>
      </Section>

      <Section heading="Accounts">
        <p>
          Keep your password to yourself; you are responsible for activity
          under your account. One person per account, and do not impersonate
          others.
        </p>
      </Section>

      <Section heading="Service as-is">
        <p>
          NIconHub is provided &quot;as is&quot;, without warranties. Icon
          availability and license metadata come from third-party libraries
          and may change or contain errors — always confirm the license at
          the original source before commercial use. To the extent allowed
          by law, NIconHub and its owner are not liable for losses arising
          from use of the site or of icons obtained through it.
        </p>
      </Section>

      <Section heading="Changes">
        <p>
          These terms may be updated; the current version will always be on
          this page. Continuing to use NIconHub after a change means you
          accept the updated terms.
        </p>
      </Section>
    </StaticPage>
  );
}
