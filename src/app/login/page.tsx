"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button, Card, Input } from "@/components/ui";
import { en } from "@/i18n/en";
import { loadAuthContext, toLoginEmail } from "@/lib/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const { loading, data, refresh } = useAuth();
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
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12 text-[#0F172A]">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-sm font-semibold text-white">
            C
          </div>
          <div>
            <p className="text-[16px] font-semibold tracking-tight text-[#0F172A]">
              {en.appName}
            </p>
            <p className="text-[12px] text-[#64748B]">{en.tagline}</p>
          </div>
        </div>

        <Card>
          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
            {en.login.title}
          </h1>
          <p className="mt-1 text-[13px] text-[#64748B]">{en.login.subtitle}</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              id="login-identifier"
              label={en.login.identifierLabel}
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={en.login.identifierPlaceholder}
            />

            {!identifier.includes("@") && identifier.trim().length > 0 ? (
              <Input
                id="login-school-code"
                label={en.login.schoolCodeLabel}
                type="text"
                required
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value)}
                placeholder={en.login.schoolCodePlaceholder}
              />
            ) : null}

            <div className="min-w-0">
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
              >
                {en.login.passwordLabel}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 pr-16 text-[14px] text-[#0F172A] focus-visible:border-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-[12px] font-medium text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                >
                  {showPassword ? en.login.hidePassword : en.login.showPassword}
                </button>
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]"
              >
                {error}
              </p>
            ) : null}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? en.login.submitting : en.login.submit}
            </Button>
            <p className="text-center text-[12px] text-[#64748B]">{en.login.forgotPassword}</p>
          </form>
        </Card>

        <footer className="mt-6 flex items-center justify-center gap-4 text-[12px] text-[#64748B]">
          <Link href="/privacy" className="hover:text-[#0F172A] hover:underline">
            {en.legal.privacyTitle}
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms" className="hover:text-[#0F172A] hover:underline">
            {en.legal.termsTitle}
          </Link>
        </footer>
      </div>
    </main>
  );
}
