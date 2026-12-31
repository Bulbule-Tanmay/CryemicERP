"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";
import { en } from "@/i18n/en";
import { loadAuthContext, toLoginEmail } from "@/lib/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const { loading, data, refresh } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && data) {
      router.replace(data.profile.must_change_password ? "/change-password" : "/dashboard");
    }
  }, [loading, data, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const supabase = getSupabaseClient();
      const email = toLoginEmail(identifier, schoolCode);
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInErr) {
        setError(en.login.invalidLogin);
        return;
      }

      const ctx = await loadAuthContext();
      if (!ctx) {
        await supabase.auth.signOut();
        setError(en.login.invalidLogin);
        return;
      }

      await refresh();
      router.replace(ctx.profile.must_change_password ? "/change-password" : "/dashboard");
    } catch {
      setError(en.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-12 text-[var(--text-primary)]">
      <div className="absolute right-4 top-4">
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        >
          {theme === "light" ? en.shell.darkMode : en.shell.lightMode}
        </button>
      </div>

      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent)] text-base font-bold text-[var(--accent-fg)]">
            C
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight">{en.appName}</p>
            <p className="text-xs text-[var(--text-muted)]">{en.tagline}</p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
          <h1 className="text-xl font-semibold tracking-tight">{en.login.title}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{en.login.subtitle}</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                {en.login.identifierLabel}
              </label>
              <input
                id="login-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={en.login.identifierPlaceholder}
                className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {!identifier.includes("@") && identifier.trim().length > 0 ? (
              <div>
                <label
                  htmlFor="login-school-code"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  {en.login.schoolCodeLabel}
                </label>
                <input
                  id="login-school-code"
                  type="text"
                  required
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value)}
                  placeholder={en.login.schoolCodePlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            ) : null}

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                {en.login.passwordLabel}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 pr-16 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? en.login.hidePassword : en.login.showPassword}
                </button>
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting ? en.login.submitting : en.login.submit}
            </button>
          </form>
        </div>

        <footer className="mt-6 flex items-center justify-center gap-4 text-xs text-[var(--text-muted)]">
          <Link href="/privacy" className="hover:text-[var(--text-primary)] hover:underline">
            {en.legal.privacyTitle}
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms" className="hover:text-[var(--text-primary)] hover:underline">
            {en.legal.termsTitle}
          </Link>
        </footer>
      </div>
    </main>
  );
}
