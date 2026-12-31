"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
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

  const totalPages = Math.max(1, Math.ceil(usersTotal / PAGE_SIZE));

  return (
    <AppShell>
      <div className="space-y-6">
        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}
        {statusMsg ? (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{statusMsg}</p>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">{en.settings.profileTab}</h1>
          <form onSubmit={saveSchoolProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder={en.settings.schoolName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder={en.settings.phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder={en.settings.email}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder={en.settings.address}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 sm:col-span-2">
              <input
                type="checkbox"
                checked={clerkEnabled}
                onChange={(e) => setClerkEnabled(e.target.checked)}
              />
              {en.settings.clerkEnabled}
            </label>
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-600">{en.settings.logoLabel}</label>
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => void uploadLogo(e.target.files?.[0])}
                className="mt-1 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingProfile ? en.common.saving : en.common.save}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{en.settings.signatoriesTab}</h2>
          <form onSubmit={addSignatory} className="mt-3 flex flex-wrap gap-2">
            <input
              type="text"
              required
              placeholder={en.settings.signatoryName}
              value={sigName}
              onChange={(e) => setSigName(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              required
              placeholder={en.settings.signatoryDesignation}
              value={sigDesignation}
              onChange={(e) => setSigDesignation(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              {en.common.create}
            </button>
          </form>

          {signatories.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">{en.common.empty}</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-200">
              {signatories.map((sig) => (
                <div key={sig.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <span className="font-medium">{sig.name}</span>{" "}
                    <span className="text-xs text-slate-500">({sig.designation})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleSignatory(sig)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  >
                    {sig.active ? en.settings.deactivate : en.settings.activate}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{en.settings.usersTab}</h2>
          <form onSubmit={addSchoolUser} className="mt-3 grid gap-2 sm:grid-cols-3">
            <select
              value={newUserRole}
              onChange={(e) =>
                setNewUserRole(e.target.value as "clerk" | "teacher" | "school_admin")
              }
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="teacher">{en.roles.teacher}</option>
              <option value="clerk">{en.roles.clerk}</option>
              <option value="school_admin">{en.roles.school_admin}</option>
            </select>
            <input
              type="text"
              required
              placeholder={en.settings.username}
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              required
              placeholder={en.settings.fullName}
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <input
              type="email"
              required
              placeholder={en.settings.userEmail}
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder={en.settings.tempPassword}
              value={newTempPassword}
              onChange={(e) => setNewTempPassword(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              {en.common.create}
            </button>
          </form>

          {users.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">{en.common.empty}</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-200">
              {users.map((u) => (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div>
                    <span className="font-medium">{u.full_name}</span>{" "}
                    <span className="text-xs text-slate-500">
                      @{u.username} · {en.roles[u.role]}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void resetUserPassword(u.id)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  >
                    {en.settings.resetPassword}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
            <button
              type="button"
              disabled={usersPage === 0}
              onClick={() => setUsersPage((p) => Math.max(0, p - 1))}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              {en.common.previous}
            </button>
            <span>
              {en.common.pageOf} {usersPage + 1} {en.common.of} {totalPages}
            </span>
            <button
              type="button"
              disabled={usersPage + 1 >= totalPages}
              onClick={() => setUsersPage((p) => p + 1)}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              {en.common.next}
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
