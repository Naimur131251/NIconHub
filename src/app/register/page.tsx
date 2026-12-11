import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";
import { isAuthConfigured } from "@/lib/server/db";

// Auth configuration is read from env at request time, not build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create account — NIconHub",
  description: "Create a free NIconHub account to sync your collection and designs across devices.",
};

export default function RegisterPage() {
  return (
    <section className="mx-auto w-full max-w-md px-4 pb-20 pt-14 sm:px-6">
      <h1 className="text-center text-4xl font-black tracking-tight text-white">
        Create <span className="text-fuchsia-400">account</span>
      </h1>
      <p className="mt-3 text-center text-slate-400">
        Free forever — sync your saved icons and your own designs across devices.
      </p>
      <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-white/5" />}>
          <AuthForm mode="register" configured={isAuthConfigured()} />
        </Suspense>
      </div>
    </section>
  );
}
