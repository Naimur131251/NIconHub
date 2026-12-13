"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signIn, signUp } from "@/lib/auth-client";

function safeNext(raw: string | null): string {
  // Only same-site paths, never an external redirect.
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/collection";
}

export default function AuthForm({
  mode,
  configured,
}: {
  mode: "login" | "register";
  configured: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";

  if (!configured) {
    return (
      <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-6 text-amber-100">
        <h2 className="text-lg font-bold">Accounts are not configured yet</h2>
        <p className="mt-2 text-sm leading-relaxed text-amber-200/90">
          This server has no database connected, so login is unavailable.
          Everything else works as a guest — your collection is saved in this
          browser. Site owner: set <code className="break-all rounded bg-black/30 px-1">MONGODB_URI</code>{" "}
          and <code className="break-all rounded bg-black/30 px-1">BETTER_AUTH_SECRET</code> in{" "}
          <code className="break-all rounded bg-black/30 px-1">.env.local</code> (see README,
          Phase 4) and restart.
        </p>
      </div>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isRegister && name.trim().length < 2) {
      setError("Please enter your name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      const result = isRegister
        ? await signUp.email({ name: name.trim(), email: email.trim(), password })
        : await signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(
          result.error.message ||
            (isRegister
              ? "Could not create your account. The email may already be registered."
              : "Wrong email or password."),
        );
        return;
      }
      router.push(next);
      router.refresh();
    } catch {
      setError("Something went wrong. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await signIn.social({
        provider: "google",
        callbackURL: next,
      });
      if (result.error) {
        setError(result.error.message || "Google sign-in failed. Please try again.");
        setBusy(false);
      }
      // On success the browser redirects to Google, then back to `next`.
    } catch {
      setError("Something went wrong. Check your connection and try again.");
      setBusy(false);
    }
  };

  const input =
    "w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-fuchsia-400/70 focus:ring-2 focus:ring-fuchsia-500/30";

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <button
        type="button"
        disabled={busy}
        onClick={google}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/15 bg-white/80 px-4 py-3 font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-50"
      >
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
          <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
        </svg>
        Continue with Google
      </button>
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-white/10" />
        <span className="text-xs font-medium text-slate-500">or with email</span>
        <span className="h-px flex-1 bg-white/10" />
      </div>
      {isRegister && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-slate-300">Name</span>
          <input
            className={input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            autoComplete="name"
            required
          />
        </label>
      )}
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-300">Email</span>
        <input
          className={input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-300">Password</span>
        <input
          className={input}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={isRegister ? "At least 8 characters" : "Your password"}
          autoComplete={isRegister ? "new-password" : "current-password"}
          required
        />
      </label>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-linear-to-r from-violet-500 via-fuchsia-500 to-cyan-400 px-4 py-3 font-bold text-white shadow-lg shadow-fuchsia-500/25 transition hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "Please wait…" : isRegister ? "Create account" : "Log in"}
      </button>

      <p className="text-center text-sm text-slate-400">
        {isRegister ? (
          <>
            Already have an account?{" "}
            <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-fuchsia-300 hover:underline">
              Log in
            </Link>
          </>
        ) : (
          <>
            New to NIconHub?{" "}
            <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-fuchsia-300 hover:underline">
              Create an account
            </Link>
          </>
        )}
      </p>
      <p className="text-center text-xs text-slate-500">
        Your saved icons and designs in this browser will be merged into your
        account — nothing is lost.
      </p>
    </form>
  );
}
