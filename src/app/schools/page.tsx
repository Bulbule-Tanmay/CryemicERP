"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { en } from "@/i18n/en";
import type { SchoolInfo } from "@/lib/roles";
import { getSupabaseClient } from "@/lib/supabase/client";

const PAGE_SIZE = 25;

export default function SchoolsPage() {
  const [schools, setSchools] = useState<SchoolInfo[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [schoolName, setSchoolName] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [adminFullName, setAdminFullName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [tempPassword, setTempPassword] = useState("");
  const [creating, setCreating] = useState(false);

  const fetchSchools = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data, count, error: qErr } = await supabase
        .from("schools")
        .select("id, name, code, address, phone, email, logo_path, status, clerk_enabled", {
          count: "exact",
        })
        .order("created_at", { ascending: false })
        .range(from, to);

      if (qErr) {
        setError(qErr.message);
        return;
      }
      setSchools((data ?? []) as SchoolInfo[]);
      setTotal(count ?? 0);
    } catch {
      setError(en.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void fetchSchools();
  }, [fetchSchools]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { error: fnErr } = await supabase.functions.invoke("admin-users", {
        body: {
          action: "create_school_with_admin",
          schoolName,
          schoolCode,
          adminFullName,
          adminUsername,
          adminEmail,
          tempPassword,
        },
      });
      if (fnErr) {
        setError(fnErr.message);
        return;
      }
      setSchoolName("");
      setSchoolCode("");
      setAdminFullName("");
      setAdminUsername("");
      setAdminEmail("");
      setTempPassword("");
      await fetchSchools();
    } catch {
      setError(en.common.errorGeneric);
    } finally {
      setCreating(false);
    }
  }

  async function toggleStatus(school: SchoolInfo) {
    const nextStatus = school.status === "active" ? "suspended" : "active";
    const supabase = getSupabaseClient();
    const { error: updErr } = await supabase
      .from("schools")
      .update({ status: nextStatus })
      .eq("id", school.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await fetchSchools();
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">{en.schools.createTitle}</h1>
          <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder={en.schools.schoolName}
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder={en.schools.schoolCode}
              value={schoolCode}
              onChange={(e) => setSchoolCode(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder={en.schools.adminFullName}
              value={adminFullName}
              onChange={(e) => setAdminFullName(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder={en.schools.adminUsername}
              value={adminUsername}
              onChange={(e) => setAdminUsername(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder={en.schools.adminEmail}
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder={en.schools.tempPassword}
              value={tempPassword}
              onChange={(e) => setTempPassword(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={creating}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {creating ? en.common.saving : en.schools.createButton}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{en.schools.title}</h2>
          {error ? (
            <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
          ) : null}

          {loading ? (
            <p className="mt-4 text-sm text-slate-500">{en.common.loading}</p>
          ) : schools.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">{en.common.empty}</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-200">
              {schools.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {s.name} <span className="text-xs text-slate-500">({s.code})</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {s.status === "active" ? en.common.active : en.common.suspended}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleStatus(s)}
                    className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {s.status === "active" ? en.schools.suspend : en.schools.activate}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              {en.common.previous}
            </button>
            <span>
              {en.common.pageOf} {page + 1} {en.common.of} {totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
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
