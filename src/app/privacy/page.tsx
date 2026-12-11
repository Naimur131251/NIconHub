import type { Metadata } from "next";
import StaticPage, { Section } from "@/components/StaticPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How NIconHub handles your data: browser localStorage for guests, account data in MongoDB, no selling of personal data.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <StaticPage
      title="Privacy Policy"
      intro="Plain and honest: NIconHub collects as little as possible, sells nothing, and works fully as a guest."
    >
      <Section heading="As a guest (no account)">
        <p>
          Your favorites, created designs and preferences are stored only in
          your own browser&apos;s <strong>localStorage</strong> on your
          device. They are not sent to our server. Clearing your browser data
          deletes them. We do not set advertising or tracking cookies.
        </p>
      </Section>

      <Section heading="With an account">
        <p>If you register, we store in our MongoDB database:</p>
        <ul>
          <li>Your name and email address, and a securely hashed password (never the plain password).</li>
          <li>Session records so you stay signed in (httpOnly cookies).</li>
          <li>Your synced favorites and created designs, so they follow you across devices.</li>
          <li>Icons you publish to the Community gallery, with your display name as author.</li>
          <li>Your likes and reports on community icons, to prevent duplicate votes.</li>
        </ul>
        <p>
          We use this data only to run the features above. We do not sell
          personal data, and we do not share it with advertisers.
        </p>
      </Section>

      <Section heading="Third-party services">
        <ul>
          <li>
            <strong>Iconify API and jsDelivr CDN</strong> — icon search data
            and SVG files are fetched through our server from these public
            services; your browser does not need to contact them directly for
            previews.
          </li>
          <li>
            <strong>Hosting and database providers</strong> (for example
            Vercel and MongoDB Atlas in production) process requests and
            stored data on our behalf and may keep standard server logs
            (IP address, timestamps) for security and reliability.
          </li>
        </ul>
      </Section>

      <Section heading="Your choices">
        <ul>
          <li>Use the site as a guest — no account is required to search, create or download.</li>
          <li>Delete favorites/designs anytime in My Collection; unpublish community icons anytime.</li>
          <li>
            To delete your account and its stored data, contact the site
            owner, <strong>MD Naimur Rahman</strong> (placeholder: add a
            contact email here before public launch).
          </li>
        </ul>
      </Section>

      <Section heading="Changes">
        <p>
          If this policy changes in a meaningful way, the updated version
          will be posted on this page.
        </p>
      </Section>
    </StaticPage>
  );
}
