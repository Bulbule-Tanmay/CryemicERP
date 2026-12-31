"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { en } from "@/i18n/en";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function ChangePasswordPage() {
  const { data, refresh } = useAuth();
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword.length < 8) {
      setError(en.changePassword.tooShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(en.changePassword.mismatch);
      return;
    }

    setSaving(true);
    try {
      const supabase = getSupabaseClient();
      const { error: authErr } = await supabase.auth.updateUser({ password: newPassword });
      if (authErr) {
        setError(authErr.message);
        return;
      }

      if (data) {
        await supabase
          .from("profiles")
          .update({ must_change_password: false })
          .eq("id", data.profile.id);
      }

      await refresh();
      setSuccess(true);
      setNewPassword("");
      setConfirmPassword("");
      router.replace("/dashboard");
    } catch {
      setError(en.common.errorGeneric);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">{en.changePassword.title}</h1>
        {data?.profile.must_change_password ? (
          <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {en.changePassword.forcedNotice}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              {en.changePassword.newPasswordLabel}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {en.changePassword.confirmPasswordLabel}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {error ? (
            <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
          ) : null}
          {success ? (
            <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {en.changePassword.success}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? en.common.saving : en.changePassword.submit}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
