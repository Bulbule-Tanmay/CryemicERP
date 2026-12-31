"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { Button, Card, EmptyState, Input, ListRow, PageTitle, Select } from "@/components/ui";
import { en } from "@/i18n/en";
import type { ProfileInfo } from "@/lib/roles";
import { getSupabaseClient } from "@/lib/supabase/client";

interface Signatory {
  id: string;
  name: string;
  designation: string;
  signature_path: string | null;
  active: boolean;
}

const PAGE_SIZE = 25;

export default function SettingsPage() {
  const { data, refresh } = useAuth();
  const school = data?.school ?? null;

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [clerkEnabled, setClerkEnabled] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [signatories, setSignatories] = useState<Signatory[]>([]);
  const [sigName, setSigName] = useState("");
  const [sigDesignation, setSigDesignation] = useState("");

  const [users, setUsers] = useState<ProfileInfo[]>([]);
  const [usersPage, setUsersPage] = useState(0);
  const [usersTotal, setUsersTotal] = useState(0);
  const [newUserRole, setNewUserRole] = useState<"clerk" | "teacher" | "school_admin">("teacher");
  const [newUsername, setNewUsername] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newTempPassword, setNewTempPassword] = useState("");

  useEffect(() => {
    if (!school) return;
    setName(school.name);
    setAddress(school.address);
    setPhone(school.phone);
    setEmail(school.email);
    setClerkEnabled(school.clerk_enabled);
  }, [school]);

  const loadSettingsData = useCallback(async () => {
    if (!school) return;
    const supabase = getSupabaseClient();
    const from = usersPage * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const [{ data: sigData }, { data: userData, count }] = await Promise.all([
      supabase
        .from("signatories")
        .select("id, name, designation, signature_path, active")
        .eq("school_id", school.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select(
          "id, user_id, school_id, student_id, role, username, full_name, active, must_change_password",
          { count: "exact" }
        )
        .eq("school_id", school.id)
        .order("created_at", { ascending: false })
        .range(from, to),
    ]);

    setSignatories((sigData ?? []) as Signatory[]);
    setUsers((userData ?? []) as ProfileInfo[]);
    setUsersTotal(count ?? 0);
  }, [school, usersPage]);

  useEffect(() => {
    void loadSettingsData();
  }, [loadSettingsData]);

  async function saveSchoolProfile(e: FormEvent) {
    e.preventDefault();
    if (!school) return;
    setSavingProfile(true);
    setError(null);
    setStatusMsg(null);
    try {
      const supabase = getSupabaseClient();
      const { error: updErr } = await supabase
        .from("schools")
        .update({ name, address, phone, email, clerk_enabled: clerkEnabled })
        .eq("id", school.id);
      if (updErr) {
        setError(updErr.message);
        return;
      }
      await refresh();
      setStatusMsg(en.common.saved);
    } finally {
      setSavingProfile(false);
    }
  }

  async function uploadLogo(file: File | undefined) {
    if (!school || !file) return;
    setError(null);
    const supabase = getSupabaseClient();
    const path = `${school.id}/logo-${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage
      .from("school-files")
      .upload(path, file, { upsert: true });
    if (upErr) {
      setError(upErr.message);
      return;
    }
    await supabase.from("schools").update({ logo_path: path }).eq("id", school.id);
    await refresh();
    setStatusMsg(en.common.saved);
  }

  async function addSignatory(e: FormEvent) {
    e.preventDefault();
    if (!school) return;
    setError(null);
    const supabase = getSupabaseClient();
    const { error: insErr } = await supabase.from("signatories").insert({
      school_id: school.id,
      name: sigName,
      designation: sigDesignation,
      active: true,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setSigName("");
    setSigDesignation("");
    await loadSettingsData();
  }

  async function uploadSignature(sig: Signatory, file: File | undefined) {
    if (!school || !file) return;
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 500_000) {
      setError(en.settings.signatureInvalid);
      return;
    }
    setError(null);
    const supabase = getSupabaseClient();
    // New path every time, so already issued documents keep their old signature.
    const ext = file.type === "image/png" ? "png" : "jpg";
    const path = `${school.id}/signatures/${sig.id}-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("school-files").upload(path, file);
    if (upErr) {
      setError(upErr.message);
      return;
    }
    const { error: dbErr } = await supabase
      .from("signatories")
      .update({ signature_path: path })
      .eq("id", sig.id);
    if (dbErr) {
      setError(dbErr.message);
      return;
    }
    await loadSettingsData();
  }

  async function toggleSignatory(sig: Signatory) {
    const supabase = getSupabaseClient();
    await supabase.from("signatories").update({ active: !sig.active }).eq("id", sig.id);
    await loadSettingsData();
  }

  async function addSchoolUser(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const supabase = getSupabaseClient();
    const { error: fnErr } = await supabase.functions.invoke("admin-users", {
      body: {
        action: "create_school_user",
        role: newUserRole,
        username: newUsername,
        fullName: newFullName,
        email: newUserEmail,
        tempPassword: newTempPassword,
      },
    });
    if (fnErr) {
      setError(fnErr.message);
      return;
    }
    setNewUsername("");
    setNewFullName("");
    setNewUserEmail("");
    setNewTempPassword("");
    await loadSettingsData();
  }

  async function resetUserPassword(profileId: string) {
    const newPassword = window.prompt(en.settings.newTempPasswordPrompt);
    if (!newPassword) return;
    setError(null);
    const supabase = getSupabaseClient();
    const { error: fnErr } = await supabase.functions.invoke("admin-users", {
      body: {
        action: "reset_user_password",
        targetProfileId: profileId,
        newPassword,
      },
    });
    if (fnErr) {
      setError(fnErr.message);
      return;
    }
    setStatusMsg(en.settings.passwordResetDone);
  }

  async function updateUser(profileId: string, changes: { full_name?: string; active?: boolean }) {
    setError(null);
    const { error: updErr } = await getSupabaseClient()
      .from("profiles")
      .update(changes)
      .eq("id", profileId);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await loadSettingsData();
  }

  const totalPages = Math.max(1, Math.ceil(usersTotal / PAGE_SIZE));

  return (
    <AppShell wide>
      <div className="space-y-6">
        <PageTitle
          title={en.settings.title}
          action={
            <>
              <Link
                href="/classes"
                className="inline-flex h-10 items-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                {en.nav.classes}
              </Link>
              <Link
                href="/export"
                className="inline-flex h-10 items-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                {en.nav.export}
              </Link>
            </>
          }
        />

        {error ? (
          <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
            {error}
          </p>
        ) : null}
        {statusMsg ? (
          <p className="rounded-lg bg-[#EFF6FF] px-3 py-2 text-[13px] font-medium text-[#1D4ED8]">
            {statusMsg}
          </p>
        ) : null}

        <Card>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.settings.profileTab}</h2>
          <form onSubmit={saveSchoolProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
            <Input
              label={en.settings.schoolName}
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label={en.settings.phone}
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label={en.settings.email}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label={en.settings.address}
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <label className="flex items-center gap-2 text-[13px] text-[#0F172A] sm:col-span-2">
              <input
                type="checkbox"
                checked={clerkEnabled}
                onChange={(e) => setClerkEnabled(e.target.checked)}
              />
              {en.settings.clerkEnabled}
            </label>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[13px] font-medium text-[#0F172A]">
                {en.settings.logoLabel}
              </label>
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => void uploadLogo(e.target.files?.[0])}
                className="text-[13px] text-[#64748B]"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? en.common.saving : en.common.save}
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.settings.signatoriesTab}</h2>
          <form onSubmit={addSignatory} className="mt-3 grid gap-3 sm:grid-cols-3">
            <Input
              label={en.settings.signatoryName}
              type="text"
              required
              value={sigName}
              onChange={(e) => setSigName(e.target.value)}
            />
            <Input
              label={en.settings.signatoryDesignation}
              type="text"
              required
              value={sigDesignation}
              onChange={(e) => setSigDesignation(e.target.value)}
            />
            <div className="flex items-end">
              <Button type="submit" className="w-full">
                {en.common.create}
              </Button>
            </div>
          </form>

          <div className="mt-4">
            {signatories.length === 0 ? (
              <EmptyState title={en.common.empty} />
            ) : (
              signatories.map((sig) => (
                <ListRow
                  key={sig.id}
                  className="flex items-center justify-between gap-2 text-[14px]"
                >
                  <div>
                    <span className="font-medium text-[#0F172A]">{sig.name}</span>{" "}
                    <span className="text-[12px] text-[#64748B]">({sig.designation})</span>
                  </div>
                  <label className="ml-auto cursor-pointer text-[12px] font-medium text-[#2563EB]">
                    {sig.signature_path ? en.settings.replaceSignature : en.settings.uploadSignature}
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="sr-only"
                      onChange={(e) => void uploadSignature(sig, e.target.files?.[0])}
                    />
                  </label>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void toggleSignatory(sig)}
                    className="h-8 px-3 text-[12px]"
                  >
                    {sig.active ? en.settings.deactivate : en.settings.activate}
                  </Button>
                </ListRow>
              ))
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.settings.usersTab}</h2>
          <form onSubmit={addSchoolUser} className="mt-3 grid gap-3 sm:grid-cols-3">
            <Select
              label={en.settings.userRole}
              value={newUserRole}
              onChange={(e) =>
                setNewUserRole(e.target.value as "clerk" | "teacher" | "school_admin")
              }
            >
              <option value="teacher">{en.roles.teacher}</option>
              <option value="clerk">{en.roles.clerk}</option>
              <option value="school_admin">{en.roles.school_admin}</option>
            </Select>
            <Input
              label={en.settings.username}
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
            />
            <Input
              label={en.settings.fullName}
              type="text"
              required
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
            />
            <Input
              label={en.settings.userEmail}
              type="email"
              required
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
            />
            <Input
              label={en.settings.tempPassword}
              type="password"
              required
              minLength={8}
              value={newTempPassword}
              onChange={(e) => setNewTempPassword(e.target.value)}
            />
            <div className="flex items-end">
              <Button type="submit" className="w-full">
                {en.common.create}
              </Button>
            </div>
          </form>

          <div className="mt-4">
            {users.length === 0 ? (
              <EmptyState title={en.common.empty} />
            ) : (
              users.map((u) => (
                <ListRow
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-[14px]"
                >
                  <div>
                    <span className="font-medium text-[#0F172A]">{u.full_name}</span>{" "}
                    <span className="text-[12px] text-[#64748B]">
                      @{u.username} · {en.roles[u.role]}
                      {u.active ? "" : ` · ${en.settings.inactive}`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      const name = window.prompt(en.settings.editNamePrompt, u.full_name)?.trim();
                      if (name) void updateUser(u.id, { full_name: name });
                    }}
                    className="h-8 px-3 text-[12px]"
                  >
                    {en.settings.editName}
                  </Button>
                  {u.user_id !== data?.profile.user_id ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void updateUser(u.id, { active: !u.active })}
                      className="h-8 px-3 text-[12px]"
                    >
                      {u.active ? en.settings.deactivate : en.settings.activate}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void resetUserPassword(u.id)}
                    className="h-8 px-3 text-[12px]"
                  >
                    {en.settings.resetPassword}
                  </Button>
                  </div>
                </ListRow>
              ))
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-[13px] text-[#64748B]">
            <Button
              type="button"
              variant="secondary"
              disabled={usersPage === 0}
              onClick={() => setUsersPage((p) => Math.max(0, p - 1))}
            >
              {en.common.previous}
            </Button>
            <span>
              {en.common.pageOf} {usersPage + 1} {en.common.of} {totalPages}
            </span>
            <Button
              type="button"
              variant="secondary"
              disabled={usersPage + 1 >= totalPages}
              onClick={() => setUsersPage((p) => p + 1)}
            >
              {en.common.next}
            </Button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
