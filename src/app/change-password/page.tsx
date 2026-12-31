"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { Button, Card, Input, PageTitle } from "@/components/ui";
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
      <div className="space-y-6">
        <PageTitle title={en.changePassword.title} />

        <Card className="max-w-md">
          {data?.profile.must_change_password ? (
            <p className="mb-4 rounded-lg bg-[#FDF0D5] px-3 py-2 text-[13px] font-medium text-[#8A5300]">
              {en.changePassword.forcedNotice}
            </p>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label={en.changePassword.newPasswordLabel}
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />

            <Input
              label={en.changePassword.confirmPasswordLabel}
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />

            {error ? (
              <p
                role="alert"
                className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]"
              >
                {error}
              </p>
            ) : null}

            {success ? (
              <p
                role="status"
                className="rounded-lg bg-[#EFF6FF] px-3 py-2 text-[13px] font-medium text-[#1D4ED8]"
              >
                {en.changePassword.success}
              </p>
            ) : null}

            <Button type="submit" disabled={saving} className="w-full">
              {saving ? en.common.saving : en.changePassword.submit}
            </Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
