import type { Metadata, Viewport } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SyncManager from "@/components/auth/SyncManager";
import DisableInspect from "@/components/DisableInspect";
import ChromeGate from "@/components/ChromeGate";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "NIconHub — Every icon. One hub.",
    template: "%s · NIconHub",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "icons",
    "icon search",
    "SVG icons",
    "free icons",
    "icon library",
    "icon creator",
    "React icons",
  ],
  verification: {
    google: "Ij9_0kLJY0DDxmghSdg3_Ov75dEmTCObvWMFpfo4mIc",
  },
  authors: [{ name: "MD Naimur Rahman" }],
  creator: "MD Naimur Rahman",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "NIconHub — Every icon. One hub.",
    description: SITE_DESCRIPTION,
    url: "/",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "NIconHub — Every icon. One hub.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "NIconHub — Every icon. One hub.",
    description: SITE_DESCRIPTION,
    images: ["/og.png"],
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#070b14",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-fuchsia-600 focus:px-4 focus:py-2 focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>
        <ChromeGate>
          <Header />
        </ChromeGate>
        <SyncManager />
        <DisableInspect />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <ChromeGate>
          <Footer />
        </ChromeGate>
      </body>
    </html>
  );
}
