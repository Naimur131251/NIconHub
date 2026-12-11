import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SyncManager from "@/components/auth/SyncManager";
import "./globals.css";

export const metadata: Metadata = {
  title: "NIconHub — Every icon. One hub.",
  description:
    "Search icons from all major open icon libraries in one place. Preview, customize color and size, copy SVG or JSX, download PNG — with license and source for every icon.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col antialiased">
        <Header />
        <SyncManager />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
